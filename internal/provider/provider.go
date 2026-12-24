// Package provider captures webpages, article indexes, podcasts, text, X posts, Hacker News, search results, YouTube videos, and disk prices.
package provider

import (
	"context"
	"errors"
	"strings"

	"github.com/martinshaw/marchive-two/internal/browser"
	"github.com/martinshaw/marchive-two/internal/store"
)

const (
	KindWebpage    = "webpage"
	KindArticles   = "article_index"
	KindPodcast    = "podcast"
	KindText       = "text_extract"
	KindTrending   = "x_trending"
	KindHN         = "hn_entry"
	KindGoogle     = "google_search"
	KindDDG        = "ddg_search"
	KindYouTube    = "youtube_video"
	KindDiskPrices = "disk_prices"
)

// KindHint is the message shown when a source kind is missing or unknown.
func KindHint() string {
	labels := Labels()
	if len(labels) == 0 {
		return "choose a source kind"
	}
	if len(labels) == 1 {
		return "choose " + labels[0]
	}
	return "choose " + strings.Join(labels[:len(labels)-1], ", ") + ", or " + labels[len(labels)-1]
}

// Summary is the outcome of one capture, even when individual items fail.
type Summary struct {
	Note   string
	Failed bool
}

// Request is everything a provider needs for one run.
type Request struct {
	Source             store.Source
	Schedule           store.Schedule
	RunID              int64
	Store              *store.Store
	Fetch              browser.Fetcher
	PodcastConcurrency int
	// DataDir is the app data directory. YouTube captures keep yt-dlp there.
	DataDir string
}

// Provider captures one kind of source.
type Provider interface {
	Kind() string
	Label() string
	Parts() []string
	UsesSelector() bool
	Check(ctx context.Context, rawURL string) (string, error)
	Run(ctx context.Context, req Request) (Summary, error)
}

// CaptureOptions is implemented by a provider that stores extra capture settings.
type CaptureOptions interface {
	ApplyOptions(out *Capture, stored Capture)
	NormalizeOptions(stored Capture) (quality, audio, comments string, err error)
	EncodeOptions(base, quality, audio, comments string) (string, error)
}

// Registry maps provider ids to implementations.
type Registry struct {
	all   map[string]Provider
	order []string
}

func NewRegistry() *Registry {
	return &Registry{all: map[string]Provider{}}
}

func allProviders() []Provider {
	return []Provider{
		Webpage{},
		ArticleIndex{},
		Podcast{},
		Text{},
		XTrending{},
		HackerNews{},
		GoogleSearch{},
		DuckDuckGo{},
		YouTube{},
		DiskPrices{},
	}
}

func DefaultRegistry() *Registry {
	r := NewRegistry()
	for _, p := range allProviders() {
		r.Register(p)
	}
	return r
}

func (r *Registry) Register(p Provider) {
	if r.all == nil {
		r.all = map[string]Provider{}
	}
	kind := p.Kind()
	if _, exists := r.all[kind]; !exists {
		r.order = append(r.order, kind)
	}
	r.all[kind] = p
}

func (r *Registry) Get(kind string) (Provider, bool) {
	p, ok := r.all[kind]
	return p, ok
}

func lookup(kind string) (Provider, bool) {
	return DefaultRegistry().Get(kind)
}

func ValidKind(kind string) bool {
	_, ok := lookup(kind)
	return ok
}

func Label(kind string) string {
	if p, ok := lookup(kind); ok {
		return p.Label()
	}
	return kind
}

func Labels() []string {
	reg := DefaultRegistry()
	out := make([]string, 0, len(reg.order))
	for _, kind := range reg.order {
		out = append(out, reg.all[kind].Label())
	}
	return out
}

func Kinds() []string {
	reg := DefaultRegistry()
	out := make([]string, len(reg.order))
	copy(out, reg.order)
	return out
}

func UsesSelector(kind string) bool {
	p, ok := lookup(kind)
	return ok && p.UsesSelector()
}

func requireFetch(fetch browser.Fetcher) error {
	if fetch == nil {
		return errors.New("this capture needs Chrome")
	}
	return nil
}
