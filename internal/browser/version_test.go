package browser

import (
	"context"
	"errors"
	"testing"
)

func TestParseChromeVersion(t *testing.T) {
	if got := parseChromeVersion("Google Chrome 156.0.8078.80\n"); got != "156.0.8078.80" {
		t.Fatalf("version %q", got)
	}
	if got := parseChromeVersion("Chromium 131.0.6778.85 built on Debian"); got != "131.0.6778.85" {
		t.Fatalf("chromium %q", got)
	}
	if got := parseChromeVersion("no version here"); got != "" {
		t.Fatalf("empty %q", got)
	}
}

func TestChromeOlder(t *testing.T) {
	if !chromeOlder("156.0.8078.80", "160.0.8195.45") {
		t.Fatal("expected 156 to be older than 160")
	}
	if chromeOlder("160.0.8195.45", "160.0.8195.45") {
		t.Fatal("same version is current")
	}
	if chromeOlder("161.0.1.0", "160.0.8195.45") {
		t.Fatal("newer chrome is current")
	}
}

func TestFillFreshnessMarksOutdatedChrome(t *testing.T) {
	origRead, origLatest := readVersion, fetchLatest
	t.Cleanup(func() {
		readVersion, fetchLatest = origRead, origLatest
		versionMu.Lock()
		cachedBin, cachedVersion, cachedLatest = "", "", ""
		versionMu.Unlock()
	})
	readVersion = func(string) (string, error) { return "156.0.8078.80", nil }
	fetchLatest = func(context.Context) (string, error) { return "160.0.8195.45", nil }
	snap := InstallSnapshot{Installed: true, Path: "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"}
	FillFreshness(&snap)
	if snap.Version != "156.0.8078.80" || snap.Latest != "160.0.8195.45" || !snap.Outdated {
		t.Fatalf("freshness %+v", snap)
	}
}

func TestFillFreshnessSkipsNetworkFailure(t *testing.T) {
	origRead, origLatest := readVersion, fetchLatest
	t.Cleanup(func() {
		readVersion, fetchLatest = origRead, origLatest
		versionMu.Lock()
		cachedBin, cachedVersion, cachedLatest = "", "", ""
		versionMu.Unlock()
	})
	readVersion = func(string) (string, error) { return "156.0.8078.80", nil }
	fetchLatest = func(context.Context) (string, error) { return "", errors.New("offline") }
	snap := InstallSnapshot{Installed: true, Path: "/chrome"}
	FillFreshness(&snap)
	if snap.Version != "156.0.8078.80" || snap.Latest != "" || snap.Outdated {
		t.Fatalf("offline freshness %+v", snap)
	}
}
