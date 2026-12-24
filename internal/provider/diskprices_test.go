package provider

import (
	"context"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"testing"
)

const diskPricesHTML = `<!DOCTYPE html>
<html lang="en">
<head><title>Diskprices (UK)</title></head>
<body>
<table>
<tbody id="diskprices-body">
<tr class="disk" data-product-type="internal_hdd" data-condition="used">
  <td class="price-per-gb hidden">£0.020</td>
  <td class="price-per-tb">£20.000</td>
  <td>£200</td>
</tr>
<tr class="disk" data-product-type="external_hdd" data-condition="used" style="display:none">
  <td class="price-per-gb hidden">£0.040</td>
  <td class="price-per-tb">£40.000</td>
  <td>£400</td>
</tr>
<tr class="disk" data-product-type="internal_ssd" data-condition="used">
  <td class="price-per-tb">£80.000</td>
</tr>
<tr class="disk" data-product-type="usb_flash" data-condition="used">
  <td class="price-per-tb">£100.000</td>
</tr>
<tr class="disk" data-product-type="dvdr" data-condition="used">
  <td class="price-per-tb">£18.000</td>
</tr>
<tr class="disk" data-product-type="lto8" data-condition="used">
  <td class="price-per-tb">£0.624</td>
</tr>
<tr class="disk" data-product-type="internal_hdd" data-condition="new">
  <td class="price-per-tb">£24.000</td>
</tr>
<tr class="disk" data-product-type="m2_nvme" data-condition="new">
  <td class="price-per-tb">£50.000</td>
</tr>
<tr class="disk" data-product-type="m2_nvme" data-condition="new">
  <td class="price-per-tb">£70.000</td>
</tr>
<tr class="disk" data-product-type="sd_card" data-condition="new">
  <td class="price-per-tb">£90.000</td>
</tr>
<tr class="disk" data-product-type="bdr" data-condition="new">
  <td class="price-per-tb">£22.000</td>
</tr>
<tr class="disk" data-product-type="lto9" data-condition="new">
  <td class="price-per-tb">£6.000</td>
</tr>
<tr class="disk" data-product-type="ddr5u" data-condition="new">
  <td class="price-per-tb">£12,000.000</td>
</tr>
</tbody>
</table>
<p>Last updated at 26 Nov 2026, 22:29 UTC. As an Amazon Associate I earn from qualifying purchases.</p>
</body>
</html>`

func TestParseDiskPricesGroupsAverages(t *testing.T) {
	report, err := parseDiskPrices(diskPricesHTML)
	if err != nil {
		t.Fatal(err)
	}
	if report.UpdatedAt != "26 Nov 2026, 22:29 UTC" {
		t.Fatalf("updated %q", report.UpdatedAt)
	}
	if len(report.Groups) != 10 {
		t.Fatalf("groups %d", len(report.Groups))
	}
	usedHDD := report.Groups[0]
	if usedHDD.Label != "Used Rotational" || usedHDD.Count != 2 {
		t.Fatalf("used rotational %+v", usedHDD)
	}
	if usedHDD.Mean == nil || *usedHDD.Mean != 30 || *usedHDD.Average != 30 || *usedHDD.Median != 30 {
		t.Fatalf("used rotational stats %+v", usedHDD)
	}
	if *usedHDD.Min != 20 || *usedHDD.Max != 40 || *usedHDD.Range != 20 {
		t.Fatalf("used rotational range %+v", usedHDD)
	}
	newSSD := report.Groups[6]
	if newSSD.Label != "New Solid State" || newSSD.Count != 2 || newSSD.Mean == nil || *newSSD.Mean != 60 {
		t.Fatalf("new ssd %+v", newSSD)
	}
	text := report.text()
	for _, label := range []string{"Used Rotational", "Used Solid State", "Used Removable", "Used Optical", "Used Tape", "New Rotational", "New Solid State", "New Removable", "New Optical", "New Tape"} {
		if !strings.Contains(text, label) {
			t.Fatalf("missing %s in %s", label, text)
		}
	}
	if strings.Contains(text, "DDR5") || strings.Contains(report.hashSource(), "ddr5") {
		t.Fatal("memory listings should stay out of the disk groups")
	}
}

func TestDiskPricesSavesSnapshotAndSkipsUnchanged(t *testing.T) {
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Type", "text/html")
		_, _ = w.Write([]byte(diskPricesHTML))
	}))
	defer srv.Close()
	previous := diskPricesURL
	diskPricesURL = srv.URL
	t.Cleanup(func() { diskPricesURL = previous })

	st, req := testReq(t, KindDiskPrices)
	req.Source.URL = "https://diskprices.uk/"
	summary, err := DiskPrices{}.Run(context.Background(), req)
	if err != nil {
		t.Fatal(err)
	}
	if summary.Note != "Saved grouped disk prices." {
		t.Fatalf("note %q", summary.Note)
	}
	located, err := st.ListLocatedItems()
	if err != nil {
		t.Fatal(err)
	}
	if len(located) != 1 {
		t.Fatalf("items %d", len(located))
	}
	item, err := st.GetItem(located[0].ID)
	if err != nil {
		t.Fatal(err)
	}
	if item.Kind != "prices" || item.URL != "https://diskprices.uk/" {
		t.Fatalf("item %+v", item)
	}
	text, err := os.ReadFile(filepath.Join(item.DownloadLocation, "text.txt"))
	if err != nil || !strings.Contains(string(text), "Used Tape") || !strings.Contains(string(text), "Average: £30.000") {
		t.Fatalf("text %s %v", text, err)
	}
	meta, err := os.ReadFile(filepath.Join(item.DownloadLocation, "metadata.json"))
	if err != nil || !strings.Contains(string(meta), `"mean": 30`) || !strings.Contains(string(meta), `"label": "New Optical"`) {
		t.Fatalf("metadata %s %v", meta, err)
	}
	if _, err := os.Stat(filepath.Join(item.DownloadLocation, "words.json")); !os.IsNotExist(err) {
		t.Fatalf("disk prices should not write words.json: %v", err)
	}
	again, err := DiskPrices{}.Run(context.Background(), req)
	if err != nil {
		t.Fatal(err)
	}
	if again.Note != "Unchanged since the last price check." {
		t.Fatalf("second note %q", again.Note)
	}
}

func TestCheckDiskPricesAddress(t *testing.T) {
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Type", "text/html")
		_, _ = w.Write([]byte(diskPricesHTML))
	}))
	defer srv.Close()
	previous := diskPricesURL
	diskPricesURL = srv.URL
	t.Cleanup(func() { diskPricesURL = previous })

	title, err := CheckAddress(context.Background(), KindDiskPrices, "https://diskprices.uk/?condition=used")
	if err != nil {
		t.Fatal(err)
	}
	if title != "Diskprices (UK)" {
		t.Fatalf("title %q", title)
	}
	if _, err := CheckAddress(context.Background(), KindDiskPrices, "https://example.com"); err == nil {
		t.Fatal("expected a host error")
	}
}
