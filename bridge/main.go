// HushSkip's optional native messaging adapter. No network, shell or page data.
package main

import (
	"embed"
	"encoding/binary"
	"encoding/json"
	"fmt"
	"io"
	"os"
	"os/exec"
	"path/filepath"
	"runtime"
	"time"
)

//go:embed files
var packed embed.FS

const id = "io.github.fire17.hushskip"
const origin = "chrome-extension://ncldmaegfeddfooaokngeemahhcbjfnn/"
const gecko = "hushskip@fire17.github.io"

type Flags struct {
	Enabled bool `json:"enabled"`
	Mute    bool `json:"mute"`
	Skip    bool `json:"skip"`
}

func write(path string, data []byte, mode os.FileMode) error {
	if err := os.MkdirAll(filepath.Dir(path), 0700); err != nil {
		return err
	}
	file, err := os.CreateTemp(filepath.Dir(path), ".hushskip-")
	if err != nil {
		return err
	}
	defer os.Remove(file.Name())
	_, err = file.Write(data)
	if err == nil {
		err = file.Chmod(mode)
	}
	e := file.Close()
	if err != nil {
		return err
	}
	if e != nil {
		return e
	}
	return os.Rename(file.Name(), path)
}
func install(data string, remove bool) error {
	home, err := os.UserHomeDir()
	if err != nil {
		return err
	}
	exe, err := os.Executable()
	if err != nil {
		return err
	}
	// Keep a stable host path even when the app moves.
	name := "bridge-1.0.0"
	if runtime.GOOS == "windows" {
		name += ".exe"
	}
	host := filepath.Join(data, name)
	if !remove {
		b, e := os.ReadFile(exe)
		if e != nil {
			return e
		}
		if e = write(host, b, 0700); e != nil {
			if _, statErr := os.Stat(host); runtime.GOOS != "windows" || statErr != nil {
				return e
			}
		}
		for _, browser := range []string{"Chromium", "Firefox"} {
			entries, e := packed.ReadDir("files/" + browser)
			if e != nil {
				return e
			}
			for _, f := range entries {
				b, e := packed.ReadFile("files/" + browser + "/" + f.Name())
				if e != nil {
					return e
				}
				if err = write(filepath.Join(data, browser, f.Name()), b, 0600); err != nil {
					return err
				}
			}
		}
	}
	paths := []string{"Google/Chrome", "Arc/User Data", "Google/Chrome for Testing", "Chromium", "BraveSoftware/Brave-Browser", "Microsoft Edge", "Vivaldi", "Mozilla"}
	base := filepath.Join(home, "Library", "Application Support")
	switch runtime.GOOS {
	case "linux":
		base = home
		paths = []string{".config/google-chrome", ".config/chromium", ".config/BraveSoftware/Brave-Browser", ".config/microsoft-edge", ".config/vivaldi", ".mozilla"}
	case "windows":
		base = data
		paths = []string{`Google\Chrome`, `Microsoft\Edge`, `Chromium`, `Mozilla`}
	}
	for _, dir := range paths {
		ff := dir == "Mozilla" || dir == ".mozilla"
		folder := filepath.Join(base, dir, "NativeMessagingHosts")
		if dir == ".mozilla" {
			folder = filepath.Join(base, dir, "native-messaging-hosts")
		}
		if runtime.GOOS == "windows" {
			folder = filepath.Join(data, dir)
		} else if !ff && dir != "Google/Chrome" && dir != ".config/google-chrome" && dir != ".config/chromium" {
			if _, err := os.Stat(filepath.Join(base, dir)); os.IsNotExist(err) {
				continue
			}
		}
		path := filepath.Join(folder, id+".json")
		m := map[string]any{"name": id, "type": "stdio", "path": host, "description": "HushSkip menu controls"}
		if ff {
			m["allowed_extensions"] = []string{gecko}
		} else {
			m["allowed_origins"] = []string{origin}
		}
		if remove {
			if e := os.Remove(path); e != nil && !os.IsNotExist(e) {
				return e
			}
		} else {
			b, _ := json.Marshal(m)
			if e := write(path, b, 0600); e != nil {
				return e
			}
		}
		if runtime.GOOS == "windows" {
			key := `HKCU\Software\` + dir + `\NativeMessagingHosts\` + id
			reg := filepath.Join(os.Getenv("SystemRoot"), "System32", "reg.exe")
			if remove {
				exec.Command(reg, "delete", key, "/f").Run()
			} else if e := exec.Command(reg, "add", key, "/ve", "/t", "REG_SZ", "/d", path, "/f").Run(); e != nil {
				return e
			}
		}
	}
	if remove {
		return write(filepath.Join(data, "disconnected"), []byte("1"), 0600)
	}
	os.Remove(filepath.Join(data, "disconnected"))
	return nil
}
func send(value any) error {
	data, err := json.Marshal(value)
	if err != nil {
		return err
	}
	if err = binary.Write(os.Stdout, binary.LittleEndian, uint32(len(data))); err != nil {
		return err
	}
	_, err = os.Stdout.Write(data)
	return err
}
func serve(dir string) error {
	// A disconnected browser closes stdin. Never accept commands on this stream.
	done := make(chan struct{})
	go func() { io.Copy(io.Discard, os.Stdin); close(done) }()
	var previous *Flags
	tick := time.NewTicker(350 * time.Millisecond)
	defer tick.Stop()
	var beat time.Time
	for {
		if _, err := os.Stat(filepath.Join(dir, "disconnected")); err == nil {
			return send(Flags{true, true, true})
		}
		flags := Flags{true, true, true}
		data, err := os.ReadFile(filepath.Join(dir, "settings.json"))
		if os.IsNotExist(err) || (err == nil && json.Unmarshal(data, &flags) == nil) {
			if previous == nil || *previous != flags {
				if err = send(flags); err != nil {
					return err
				}
				previous = &flags
			}
		}
		if time.Since(beat) > 4*time.Second {
			beat = time.Now()
			if err := write(filepath.Join(dir, "connected"), []byte(fmt.Sprint(beat.UnixMilli())), 0600); err != nil {
				return err
			}
		}
		request := filepath.Join(dir, "test.request")
		if info, e := os.Stat(request); e == nil && time.Since(info.ModTime()) < 6*time.Second && os.Remove(request) == nil {
			if e = send(map[string]bool{"test": true}); e != nil {
				return e
			}
		}
		select {
		case <-done:
			return nil
		case <-tick.C:
		}
	}
}
func main() {
	var err error
	if len(os.Args) == 3 && (os.Args[1] == "install" || os.Args[1] == "remove") {
		if !filepath.IsAbs(os.Args[2]) || filepath.Base(os.Args[2]) != id {
			os.Exit(2)
		}
		err = install(os.Args[2], os.Args[1] == "remove")
	} else {
		exe, e := os.Executable()
		if e != nil {
			os.Exit(1)
		}
		err = serve(filepath.Dir(exe))
	}
	if err != nil {
		fmt.Fprintln(os.Stderr, err)
		os.Exit(1)
	}
}
