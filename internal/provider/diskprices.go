package provider

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"math"
	"net/http"
	"net/url"
	"os"
	"path/filepath"
	"sort"
	"strconv"
	"strings"
	"time"

	"github.com/martinshaw/marchive-two/internal/store"
	"github.com/martinshaw/marchive-two/internal/version"
	"golang.org/x/net/html"
)

const (
	diskPricesPage  = "https://diskprices.uk/"
	diskPricesLimit = 8 << 20
	diskItemKind    = "prices"
)

// diskPricesURL is the page fetched for a run. Tests point it at a local server.
var diskPricesURL = diskPricesPage

var diskGroups = []diskGroup{
	{ID: "used-rotational", Label: "Used Rotational", Condition: "used", Category: "rotational"},
	{ID: "used-solid-state", Label: "Used Solid State", Condition: "used", Category: "solid-state"},
	{ID: "used-removable", Label: "Used Removable", Condition: "used", Category: "removable"},
	{ID: "used-optical", Label: "Used Optical", Condition: "used", Category: "optical"},
	{ID: "used-tape", Label: "Used Tape", Condition: "used", Category: "tape"},
	{ID: "new-rotational", Label: "New Rotational", Condition: "new", Category: "rotational"},
	{ID: "new-solid-state", Label: "New Solid State", Condition: "new", Category: "solid-state"},
	{ID: "new-removable", Label: "New Removable", Condition: "new", Category: "removable"},
	{ID: "new-optical", Label: "New Optical", Condition: "new", Category: "optical"},
	{ID: "new-tape", Label: "New Tape", Condition: "new", Category: "tape"},
}

// DiskPrices records grouped average prices from Diskprices (UK).
type DiskPrices struct{}

func (DiskPrices) Kind() string { return KindDiskPrices }

func (DiskPrices) Label() string { return "Disk prices" }

func (DiskPrices) Parts() []string { return []string{"text", "metadata", "words"} }

func (DiskPrices) UsesSelector() bool { return false }

func (DiskPrices) Check(ctx context.Context, rawURL string) (string, error) {
	return checkDiskPrices(ctx, rawURL)
}

func (DiskPrices) Run(ctx context.Context, req Request) (Summary, error) {
	if !diskPricesHost(req.Source.URL) {
		return Summary{}, errNotDiskPrices
	}
	capture := Resolve(req.Source.Provider, req.Source.Capture)
	page, err := fetchDiskPrices(ctx, diskPricesFetchURL(req.Source.URL))
	if err != nil {
		return Summary{}, err
	}
	report, err := parseDiskPrices(page)
	if err != nil {
		return Summary{}, err
	}
	report.URL = diskPricesPage
	hash := ContentHash(report.hashSource())
	latest, ok, err := req.Store.LatestContentHash(req.Source.ID, diskItemKind)
	if err != nil {
		return Summary{}, err
	}
	if ok && latest == hash {
		return Summary{Note: "Unchanged since the last price check."}, nil
	}
	seen, err := req.Store.ItemSeen(req.Source.ID, hash)
	if err != nil {
		return Summary{}, err
	}
	if seen {
		return Summary{Note: "Already archived an identical price check."}, nil
	}
	item, err := saveDiskPrices(req, report, hash, capture)
	if errors.Is(err, store.ErrExists) {
		return Summary{Note: "Already archived an identical price check."}, nil
	}
	if err != nil {
		return Summary{}, err
	}
	maybeRenameSource(req, item.Title)
	return Summary{Note: "Saved grouped disk prices."}, nil
}

type diskGroup struct {
	ID        string
	Label     string
	Condition string
	Category  string
}

type diskListing struct {
	ProductType string
	Condition   string
	PricePerTB  float64
}

type diskStats struct {
	ID        string   `json:"id"`
	Label     string   `json:"label"`
	Condition string   `json:"condition"`
	Category  string   `json:"category"`
	Count     int      `json:"count"`
	Average   *float64 `json:"average,omitempty"`
	Mean      *float64 `json:"mean,omitempty"`
	Median    *float64 `json:"median,omitempty"`
	Min       *float64 `json:"min,omitempty"`
	Max       *float64 `json:"max,omitempty"`
	Range     *float64 `json:"range,omitempty"`
}

type diskReport struct {
	Title     string      `json:"title"`
	URL       string      `json:"url"`
	Currency  string      `json:"currency"`
	Unit      string      `json:"unit"`
	UpdatedAt string      `json:"updatedAt,omitempty"`
	Groups    []diskStats `json:"groups"`
	Provider  string      `json:"provider,omitempty"`
	Extractor string      `json:"extractor,omitempty"`
	Hash      string      `json:"contentHash,omitempty"`
	Captured  string      `json:"capturedAt,omitempty"`
}

func (r diskReport) hashSource() string {
	var b strings.Builder
	b.WriteString(r.UpdatedAt)
	for _, group := range r.Groups {
		fmt.Fprintf(&b, "\n%s %d", group.ID, group.Count)
		if group.Mean != nil {
			fmt.Fprintf(&b, " %.3f %.3f %.3f %.3f %.3f", *group.Average, *group.Mean, *group.Median, *group.Min, *group.Max)
		}
	}
	return b.String()
}

func (r diskReport) text() string {
	var b strings.Builder
	b.WriteString(r.Title)
	b.WriteByte('\n')
	if r.UpdatedAt != "" {
		b.WriteString("Last updated at ")
		b.WriteString(r.UpdatedAt)
		b.WriteByte('\n')
	}
	b.WriteString("Prices are pounds per terabyte.\n")
	for _, group := range r.Groups {
		b.WriteByte('\n')
		b.WriteString(group.Label)
		b.WriteByte('\n')
		fmt.Fprintf(&b, "  Listings: %d\n", group.Count)
		if group.Count == 0 || group.Mean == nil {
			b.WriteString("  No listings.\n")
			continue
		}
		fmt.Fprintf(&b, "  Average: £%.3f\n", *group.Average)
		fmt.Fprintf(&b, "  Mean: £%.3f\n", *group.Mean)
		fmt.Fprintf(&b, "  Median: £%.3f\n", *group.Median)
		fmt.Fprintf(&b, "  Range: £%.3f to £%.3f (£%.3f)\n", *group.Min, *group.Max, *group.Range)
	}
	return b.String()
}

func checkDiskPrices(ctx context.Context, rawURL string) (string, error) {
	if !diskPricesHost(rawURL) {
		return "", errNotDiskPrices
	}
	page, err := fetchDiskPrices(ctx, diskPricesFetchURL(rawURL))
	if err != nil {
		return "", err
	}
	if _, err := parseDiskPrices(page); err != nil {
		return "", err
	}
	title := htmlTitle([]byte(page))
	if title == "" {
		title = "Diskprices (UK)"
	}
	return title, nil
}

func diskPricesHost(raw string) bool {
	u, err := url.Parse(strings.TrimSpace(raw))
	if err != nil || (u.Scheme != "http" && u.Scheme != "https") || u.Host == "" {
		return false
	}
	host := strings.TrimPrefix(strings.ToLower(u.Hostname()), "www.")
	return host == "diskprices.uk"
}

func diskPricesFetchURL(raw string) string {
	if diskPricesURL != diskPricesPage {
		return diskPricesURL
	}
	if !diskPricesHost(raw) {
		return diskPricesPage
	}
	return diskPricesPage
}

func fetchDiskPrices(ctx context.Context, rawURL string) (string, error) {
	var body []byte
	_, err := withRetry(ctx, 1, func(ctx context.Context) error {
		req, err := http.NewRequestWithContext(ctx, http.MethodGet, rawURL, nil)
		if err != nil {
			return errCouldNotOpen
		}
		req.Header.Set("User-Agent", "Marchive/"+version.Version)
		req.Header.Set("Accept", "text/html, */*")
		resp, err := mediaClient.Do(req)
		if err != nil {
			return errCouldNotOpen
		}
		defer resp.Body.Close()
		if resp.StatusCode < 200 || resp.StatusCode >= 300 {
			return fmt.Errorf("that address returned HTTP %d", resp.StatusCode)
		}
		body, err = io.ReadAll(io.LimitReader(resp.Body, diskPricesLimit+1))
		if err != nil {
			return errCouldNotOpen
		}
		if int64(len(body)) > diskPricesLimit {
			return fmt.Errorf("response is larger than %d bytes", diskPricesLimit)
		}
		return nil
	})
	if err != nil {
		return "", err
	}
	return string(body), nil
}

func parseDiskPrices(page string) (diskReport, error) {
	doc, err := html.Parse(strings.NewReader(page))
	if err != nil {
		return diskReport{}, errors.New("Diskprices returned an unreadable page")
	}
	listings := diskListings(doc)
	if len(listings) == 0 {
		return diskReport{}, errors.New("Diskprices did not list any drives")
	}
	report := diskReport{
		Title:     "Disk prices",
		URL:       diskPricesPage,
		Currency:  "GBP",
		Unit:      "pricePerTB",
		UpdatedAt: diskUpdatedAt(page),
		Groups:    groupDiskStats(listings),
	}
	return report, nil
}

func diskListings(doc *html.Node) []diskListing {
	var out []diskListing
	var walk func(*html.Node)
	walk = func(n *html.Node) {
		if n.Type == html.ElementNode && n.Data == "tr" && classHas(n, "disk") {
			listing, ok := diskRow(n)
			if ok {
				out = append(out, listing)
			}
			return
		}
		for child := n.FirstChild; child != nil; child = child.NextSibling {
			walk(child)
		}
	}
	walk(doc)
	return out
}

func diskRow(n *html.Node) (diskListing, bool) {
	product := strings.ToLower(strings.TrimSpace(attr(n, "data-product-type")))
	condition := strings.ToLower(strings.TrimSpace(attr(n, "data-condition")))
	if diskCategory(product) == "" || (condition != "new" && condition != "used") {
		return diskListing{}, false
	}
	price, ok := diskPricePerTB(n)
	if !ok {
		return diskListing{}, false
	}
	return diskListing{ProductType: product, Condition: condition, PricePerTB: price}, true
}

func diskPricePerTB(row *html.Node) (float64, bool) {
	for child := row.FirstChild; child != nil; child = child.NextSibling {
		if child.Type == html.ElementNode && child.Data == "td" && classHas(child, "price-per-tb") {
			return parseGBP(nodeText(child))
		}
	}
	return 0, false
}

func parseGBP(raw string) (float64, bool) {
	text := strings.TrimSpace(raw)
	text = strings.TrimPrefix(text, "£")
	text = strings.ReplaceAll(text, ",", "")
	text = strings.TrimSpace(text)
	if text == "" {
		return 0, false
	}
	value, err := strconv.ParseFloat(text, 64)
	if err != nil || math.IsNaN(value) || math.IsInf(value, 0) || value < 0 {
		return 0, false
	}
	return value, true
}

func diskCategory(productType string) string {
	switch productType {
	case "external_hdd", "external_hdd25", "internal_hdd", "internal_hdd25", "internal_sshd", "internal_sas":
		return "rotational"
	case "external_ssd", "internal_ssd", "m2_ssd", "m2_nvme", "u2":
		return "solid-state"
	case "microsd", "sd_card", "cf_card", "cfast_card", "cfexpress", "usb_flash":
		return "removable"
	case "bdrw", "bdr", "dvdrw", "dvdr", "cdrw", "cdr":
		return "optical"
	case "lto3", "lto4", "lto5", "lto6", "lto7", "lto8", "lto9":
		return "tape"
	default:
		return ""
	}
}

func groupDiskStats(listings []diskListing) []diskStats {
	buckets := map[string][]float64{}
	for _, listing := range listings {
		category := diskCategory(listing.ProductType)
		if category == "" {
			continue
		}
		key := listing.Condition + "-" + category
		buckets[key] = append(buckets[key], listing.PricePerTB)
	}
	out := make([]diskStats, 0, len(diskGroups))
	for _, group := range diskGroups {
		values := buckets[group.Condition+"-"+group.Category]
		out = append(out, summarizeDiskGroup(group, values))
	}
	return out
}

func summarizeDiskGroup(group diskGroup, values []float64) diskStats {
	stats := diskStats{
		ID:        group.ID,
		Label:     group.Label,
		Condition: group.Condition,
		Category:  group.Category,
		Count:     len(values),
	}
	if len(values) == 0 {
		return stats
	}
	sorted := append([]float64(nil), values...)
	sort.Float64s(sorted)
	sum := 0.0
	for _, value := range sorted {
		sum += value
	}
	mean := roundPrice(sum / float64(len(sorted)))
	median := roundPrice(diskMedian(sorted))
	min := roundPrice(sorted[0])
	max := roundPrice(sorted[len(sorted)-1])
	spread := roundPrice(max - min)
	stats.Average = &mean
	stats.Mean = &mean
	stats.Median = &median
	stats.Min = &min
	stats.Max = &max
	stats.Range = &spread
	return stats
}

func diskMedian(sorted []float64) float64 {
	n := len(sorted)
	if n%2 == 1 {
		return sorted[n/2]
	}
	return (sorted[n/2-1] + sorted[n/2]) / 2
}

func roundPrice(value float64) float64 {
	return math.Round(value*1000) / 1000
}

func diskUpdatedAt(page string) string {
	lower := strings.ToLower(page)
	marker := "last updated at "
	start := strings.Index(lower, marker)
	if start < 0 {
		return ""
	}
	rest := page[start+len(marker):]
	end := strings.IndexAny(rest, ".<")
	if end < 0 {
		end = len(rest)
	}
	return strings.Join(strings.Fields(rest[:end]), " ")
}

func saveDiskPrices(req Request, report diskReport, hash string, capture Capture) (store.Item, error) {
	text := report.text()
	report.Provider = req.Source.Provider
	report.Extractor = "disk-prices"
	report.Hash = hash
	report.Captured = time.Now().UTC().Format(time.RFC3339)
	title := report.Title
	if report.UpdatedAt != "" {
		title = report.Title + " · " + report.UpdatedAt
	}
	root, err := sourceCaptureDir(req)
	if err != nil {
		return store.Item{}, err
	}
	dirName := time.Now().UTC().Format("2006-01-02T15-04-05Z") + "-" + ShortHash(hash)
	dir := filepath.Join(root, dirName)
	if err := os.MkdirAll(dir, 0o755); err != nil {
		return store.Item{}, err
	}
	cleanup := true
	defer func() {
		if cleanup {
			os.RemoveAll(dir)
		}
	}()
	if capture.Text {
		if err := os.WriteFile(filepath.Join(dir, "text.txt"), []byte(text), 0o644); err != nil {
			return store.Item{}, err
		}
	}
	if capture.Metadata {
		raw, err := json.MarshalIndent(report, "", "  ")
		if err != nil {
			return store.Item{}, err
		}
		if err := os.WriteFile(filepath.Join(dir, "metadata.json"), append(raw, '\n'), 0o644); err != nil {
			return store.Item{}, err
		}
	}
	if capture.Words {
		index := BuildWordIndex(title, text)
		raw, err := json.MarshalIndent(index, "", "  ")
		if err != nil {
			return store.Item{}, err
		}
		if err := os.WriteFile(filepath.Join(dir, "words.json"), append(raw, '\n'), 0o644); err != nil {
			return store.Item{}, err
		}
	}
	item := store.Item{
		SourceID:         req.Source.ID,
		RunID:            req.RunID,
		IdentityKey:      hash,
		Kind:             diskItemKind,
		Title:            title,
		URL:              diskPricesPage,
		Status:           store.StatusSucceeded,
		DownloadLocation: dir,
		ContentHash:      hash,
	}
	id, err := req.Store.InsertItem(item)
	if err != nil {
		return store.Item{}, err
	}
	item.ID = id
	cleanup = false
	return item, nil
}
