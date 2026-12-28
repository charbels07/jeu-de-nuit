// Scout Feud: opens the game in the browser of this PC. Nothing is reachable from the network.
package main

import (
	"bufio"
	_ "embed"
	"fmt"
	"io"
	"net"
	"net/http"
	"os"
	"os/exec"
	"runtime"
	"time"
)

//go:embed host.html
var page []byte

const name = "scoutfeud-2"

func routes() http.Handler {
	m := http.NewServeMux()
	m.HandleFunc("/api/ping", func(w http.ResponseWriter, r *http.Request) { io.WriteString(w, name) })
	m.HandleFunc("/", func(w http.ResponseWriter, r *http.Request) {
		if r.URL.Path != "/" {
			http.Redirect(w, r, "/", http.StatusFound)
			return
		}
		w.Header().Set("Content-Type", "text/html; charset=utf-8")
		w.Header().Set("Cache-Control", "no-store")
		w.Write(page)
	})
	return m
}

func open(url string) {
	if os.Getenv("SCOUT_NO_BROWSER") != "" {
		return
	}
	switch runtime.GOOS {
	case "windows":
		exec.Command("rundll32", "url.dll,FileProtocolHandler", url).Start()
	case "darwin":
		exec.Command("open", url).Start()
	default:
		exec.Command("xdg-open", url).Start()
	}
}

// running tells whether this port is taken by the game itself.
func running(port int) bool {
	c := http.Client{Timeout: 700 * time.Millisecond}
	r, err := c.Get(fmt.Sprintf("http://127.0.0.1:%d/api/ping", port))
	if err != nil {
		return false
	}
	defer r.Body.Close()
	b, _ := io.ReadAll(io.LimitReader(r.Body, 64))
	return string(b) == name
}

func main() {
	fmt.Println("\n  SCOUT FEUD")
	// the port stays the same from one game to the next, because the browser keeps the questions typed by the chief per address
	for port := 8080; port < 8090; port++ {
		url := fmt.Sprintf("http://localhost:%d/", port)
		l, err := net.Listen("tcp4", fmt.Sprintf("127.0.0.1:%d", port))
		if err != nil {
			if running(port) {
				fmt.Printf("\n  Le jeu est deja ouvert : %s\n", url)
				open(url)
				time.Sleep(3 * time.Second)
				return
			}
			continue
		}
		fmt.Printf("\n  Le jeu : %s\n", url)
		fmt.Print("\n  Laisse cette fenetre ouverte pendant le jeu. Ferme-la pour arreter.\n")
		open(url)
		s := &http.Server{Handler: routes(), ReadHeaderTimeout: 10 * time.Second}
		fmt.Println("\n  Erreur :", s.Serve(l))
		return
	}
	fmt.Println("\n  Les ports 8080 a 8089 sont tous occupes. Ferme les autres programmes et recommence. (Entree pour quitter)")
	bufio.NewReader(os.Stdin).ReadString('\n')
}
