package browser

import (
	"context"
	"encoding/json"
	"fmt"
	"net/http"
	"os/exec"
	"runtime"
	"strconv"
	"strings"
	"sync"
	"time"

	"github.com/martinshaw/marchive-two/internal/version"
)

const chromeVersionTTL = 12 * time.Hour

var (
	versionMu      sync.Mutex
	cachedBin      string
	cachedVersion  string
	cachedLatest   string
	cachedLatestAt time.Time
	readVersion    = chromeVersion
	fetchLatest    = downloadLatestChrome
)

// FillFreshness records the installed Chrome version and whether it is behind current stable.
func FillFreshness(snap *InstallSnapshot) {
	if snap == nil || !snap.Installed || snap.Path == "" {
		return
	}
	installed, err := installedVersion(snap.Path)
	if err != nil || installed == "" {
		return
	}
	snap.Version = installed
	latest, err := latestStable()
	if err != nil || latest == "" {
		return
	}
	snap.Latest = latest
	snap.Outdated = chromeOlder(installed, latest)
}

func installedVersion(bin string) (string, error) {
	versionMu.Lock()
	if cachedBin == bin && cachedVersion != "" {
		version := cachedVersion
		versionMu.Unlock()
		return version, nil
	}
	versionMu.Unlock()
	got, err := readVersion(bin)
	if err != nil {
		return "", err
	}
	versionMu.Lock()
	cachedBin = bin
	cachedVersion = got
	versionMu.Unlock()
	return got, nil
}

func latestStable() (string, error) {
	versionMu.Lock()
	if cachedLatest != "" && time.Since(cachedLatestAt) < chromeVersionTTL {
		latest := cachedLatest
		versionMu.Unlock()
		return latest, nil
	}
	versionMu.Unlock()
	ctx, cancel := context.WithTimeout(context.Background(), 8*time.Second)
	defer cancel()
	got, err := fetchLatest(ctx)
	if err != nil {
		return "", err
	}
	versionMu.Lock()
	cachedLatest = got
	cachedLatestAt = time.Now()
	versionMu.Unlock()
	return got, nil
}

func chromeVersion(bin string) (string, error) {
	ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
	defer cancel()
	out, err := exec.CommandContext(ctx, bin, "--version").Output()
	if err != nil {
		return "", err
	}
	version := parseChromeVersion(string(out))
	if version == "" {
		return "", fmt.Errorf("chrome did not print a version")
	}
	return version, nil
}

func parseChromeVersion(text string) string {
	for _, field := range strings.Fields(text) {
		if chromeVersionText(field) {
			return field
		}
	}
	return ""
}

func chromeVersionText(text string) bool {
	parts := strings.Split(text, ".")
	if len(parts) < 2 {
		return false
	}
	for _, part := range parts {
		if part == "" {
			return false
		}
		if _, err := strconv.Atoi(part); err != nil {
			return false
		}
	}
	return true
}

func chromeOlder(installed, latest string) bool {
	left := strings.Split(installed, ".")
	right := strings.Split(latest, ".")
	n := len(left)
	if len(right) > n {
		n = len(right)
	}
	for i := 0; i < n; i++ {
		a, b := 0, 0
		if i < len(left) {
			a, _ = strconv.Atoi(left[i])
		}
		if i < len(right) {
			b, _ = strconv.Atoi(right[i])
		}
		if a < b {
			return true
		}
		if a > b {
			return false
		}
	}
	return false
}

func downloadLatestChrome(ctx context.Context) (string, error) {
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, latestChromeURL(), nil)
	if err != nil {
		return "", err
	}
	req.Header.Set("User-Agent", "Marchive/"+version.Version)
	resp, err := http.DefaultClient.Do(req)
	if err != nil {
		return "", err
	}
	defer resp.Body.Close()
	if resp.StatusCode < 200 || resp.StatusCode >= 300 {
		return "", fmt.Errorf("chrome version: HTTP %d", resp.StatusCode)
	}
	var payload struct {
		Versions []struct {
			Version string `json:"version"`
		} `json:"versions"`
	}
	if err := json.NewDecoder(resp.Body).Decode(&payload); err != nil {
		return "", err
	}
	if len(payload.Versions) == 0 || !chromeVersionText(payload.Versions[0].Version) {
		return "", fmt.Errorf("chrome version list was empty")
	}
	return payload.Versions[0].Version, nil
}

func latestChromeURL() string {
	platform := "linux"
	switch runtime.GOOS {
	case "darwin":
		platform = "mac"
	case "windows":
		platform = "win"
	}
	return "https://versionhistory.googleapis.com/v1/chrome/platforms/" + platform + "/channels/stable/versions?pageSize=1"
}
