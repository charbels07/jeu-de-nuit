// Scoutillion server: serves the big screen on this PC and the phone page on the game Wi-Fi.
package main

import (
	"bufio"
	_ "embed"
	"encoding/json"
	"fmt"
	"io"
	"net"
	"net/http"
	"os"
	"os/exec"
	"runtime"
	"sort"
	"strings"
	"sync"
	"time"
	"unicode/utf8"
)

//go:embed host.html
var hostPage []byte

//go:embed phone.html
var phonePage []byte

type answer struct {
	Fr, En string
	K      []string
}

type player struct {
	id, name   string
	team       int
	x          string
	final, ask bool
	qk         string
	seen       time.Time
	order      int
}

type hostState struct {
	Phase string                     `json:"phase"`
	QK    string                     `json:"qk"`
	Left  int64                      `json:"left"`
	Teams int                        `json:"teams"`
	Res   map[string]json.RawMessage `json:"res"`
	Keys  []answer                   `json:"keys"`
	Pub   json.RawMessage            `json:"pub"`
}

const maxPlayers = 300

type game struct {
	sync.Mutex
	st      hostState
	at      time.Time
	players map[string]*player
	kicked  map[string]bool
	n       int
}

func newGame() *game {
	return &game{players: map[string]*player{}, kicked: map[string]bool{},
		st: hostState{Phase: "lobby", Pub: json.RawMessage(`{"phase":"lobby","qk":"","lang":"","teams":[]}`)}}
}

// left is what remains on the clock; it stands still while the game is paused.
func (g *game) left() int64 {
	l := g.st.Left
	if g.st.Phase == "think" || g.st.Phase == "lead" {
		l -= time.Since(g.at).Milliseconds()
	}
	return max(l, 0)
}

// fresh forgets the answer to an earlier question.
func (g *game) fresh(p *player) {
	if p.qk != g.st.QK {
		p.qk, p.x, p.final, p.ask = g.st.QK, "", false, false
	}
}

func cut(s string, n int) string {
	s = strings.TrimSpace(strings.ToValidUTF8(s, ""))
	if r := []rune(s); len(r) > n {
		s = string(r[:n])
	}
	return s
}

// ---- same reading rules as src/match.js

func dist(a, b []rune) int {
	d := make([][]int, len(a)+1)
	for i := range d {
		d[i] = make([]int, len(b)+1)
		d[i][0] = i
	}
	for j := range d[0] {
		d[0][j] = j
	}
	for i := 1; i <= len(a); i++ {
		for j := 1; j <= len(b); j++ {
			c := 1
			if a[i-1] == b[j-1] {
				c = 0
			}
			d[i][j] = min(d[i-1][j]+1, d[i][j-1]+1, d[i-1][j-1]+c)
			if i > 1 && j > 1 && a[i-1] == b[j-2] && a[i-2] == b[j-1] {
				d[i][j] = min(d[i][j], d[i-2][j-2]+1)
			}
		}
	}
	return d[len(a)][len(b)]
}

func fold(s string) string {
	s = strings.ReplaceAll(s, "ph", "f")
	s = strings.ReplaceAll(s, "qu", "k")
	s = strings.NewReplacer("h", "", "c", "k", "q", "k", "y", "i", "z", "s").Replace(s)
	var out []rune
	for _, r := range s {
		if len(out) == 0 || out[len(out)-1] != r {
			out = append(out, r)
		}
	}
	return string(out)
}

// find gives 2 for an answer on the list, 1 for one that is close, 0 otherwise.
func find(keys []answer, x string) (*answer, int) {
	var best *answer
	score := 0
	if x == "" {
		return nil, 0
	}
	xr, xf := []rune(x), []rune(fold(x))
	for i := range keys {
		for _, k := range keys[i].K {
			v, kr := 0, []rune(k)
			n := min(len(xr), len(kr))
			switch {
			case k == x:
				v = 1000
			case len(kr) > 3 && strings.Contains(" "+x+" ", " "+k+" "):
				v = 500 + len(kr)
			case x+"s" == k || x == k+"s":
				v = 500
			case n > 3:
				lim := 1
				if n > 11 {
					lim = 3
				} else if n > 6 {
					lim = 2
				}
				if d := min(dist(xr, kr), dist(xf, []rune(fold(k)))); d <= lim {
					v = 400 - d*10
				}
			}
			if v > score {
				score, best = v, &keys[i]
			}
		}
	}
	if score >= 500 {
		return best, 2
	}
	if score > 0 {
		return best, 1
	}
	return nil, 0
}

// ---- web

func send(w http.ResponseWriter, v any) {
	w.Header().Set("Content-Type", "application/json; charset=utf-8")
	json.NewEncoder(w).Encode(v)
}

func read(w http.ResponseWriter, r *http.Request, v any, limit int64) bool {
	if r.Method != http.MethodPost {
		http.Error(w, "POST", http.StatusMethodNotAllowed)
		return false
	}
	if json.NewDecoder(http.MaxBytesReader(w, r.Body, limit)).Decode(v) != nil {
		http.Error(w, "bad request", http.StatusBadRequest)
		return false
	}
	return true
}

func page(b []byte) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Type", "text/html; charset=utf-8")
		w.Write(b)
	}
}

// local is true only for this PC, asking for itself by its own name.
func local(r *http.Request) bool {
	h, _, err := net.SplitHostPort(r.RemoteAddr)
	if err != nil {
		return false
	}
	ip := net.ParseIP(h)
	name := r.Host
	if n, _, err := net.SplitHostPort(r.Host); err == nil {
		name = n
	}
	return ip != nil && ip.IsLoopback() && (name == "localhost" || name == "127.0.0.1")
}

func hostOnly(f http.HandlerFunc) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		if !local(r) || r.Header.Get("X-Scout") != "1" {
			http.Error(w, "forbidden", http.StatusForbidden)
			return
		}
		f(w, r)
	}
}

type addr struct {
	Name string `json:"name"`
	URL  string `json:"url"`
}

// addresses lists the Wi-Fi and cable addresses of this PC, the likeliest one first.
func addresses(port int) []addr {
	out := []addr{}
	ifs, _ := net.Interfaces()
	rank := func(n string) int {
		n = strings.ToLower(n)
		for _, s := range []string{"virtual", "vethernet", "vmware", "vbox", "docker", "wsl", "tailscale", "vpn", "bluetooth", "zerotier", "hamachi"} {
			if strings.Contains(n, s) {
				return 2
			}
		}
		if strings.Contains(n, "wi-fi") || strings.Contains(n, "wifi") || strings.Contains(n, "wlan") || strings.Contains(n, "wireless") {
			return 0
		}
		return 1
	}
	for _, i := range ifs {
		if i.Flags&net.FlagUp == 0 || i.Flags&net.FlagLoopback != 0 {
			continue
		}
		as, _ := i.Addrs()
		for _, a := range as {
			if n, ok := a.(*net.IPNet); ok {
				if ip := n.IP.To4(); ip != nil && !ip.IsLinkLocalUnicast() {
					out = append(out, addr{i.Name, fmt.Sprintf("http://%s:%d", ip, port)})
				}
			}
		}
	}
	sort.SliceStable(out, func(a, b int) bool { return rank(out[a].Name) < rank(out[b].Name) })
	return out
}

func (g *game) routes(port int) http.Handler {
	m := http.NewServeMux()
	m.HandleFunc("/api/ping", func(w http.ResponseWriter, r *http.Request) { io.WriteString(w, "scoutillion") })
	m.HandleFunc("/host", func(w http.ResponseWriter, r *http.Request) {
		if !local(r) {
			http.Redirect(w, r, "/", http.StatusFound)
			return
		}
		page(hostPage)(w, r)
	})
	m.HandleFunc("/", func(w http.ResponseWriter, r *http.Request) {
		if r.URL.Path != "/" {
			if strings.HasPrefix(r.URL.Path, "/api/") || strings.Contains(r.URL.Path, ".") {
				http.NotFound(w, r)
				return
			}
			http.Redirect(w, r, "/", http.StatusFound)
			return
		}
		page(phonePage)(w, r)
	})

	m.HandleFunc("/api/host/info", hostOnly(func(w http.ResponseWriter, r *http.Request) { send(w, addresses(port)) }))
	m.HandleFunc("/api/host/players", hostOnly(func(w http.ResponseWriter, r *http.Request) {
		g.Lock()
		defer g.Unlock()
		type row struct {
			ID    string `json:"id"`
			Name  string `json:"name"`
			Team  int    `json:"team"`
			X     string `json:"x"`
			Ask   bool   `json:"ask"`
			Final bool   `json:"final"`
			Ago   int64  `json:"ago"`
			order int
		}
		l := []row{}
		for _, p := range g.players {
			if p.team < g.st.Teams {
				g.fresh(p)
				l = append(l, row{p.id, p.name, p.team, p.x, p.ask, p.final, time.Since(p.seen).Milliseconds(), p.order})
			}
		}
		sort.Slice(l, func(a, b int) bool { return l[a].order < l[b].order })
		send(w, map[string]any{"qk": g.st.QK, "players": l})
	}))
	m.HandleFunc("/api/host/kick", hostOnly(func(w http.ResponseWriter, r *http.Request) {
		var b struct{ ID string }
		if !read(w, r, &b, 4096) {
			return
		}
		g.Lock()
		defer g.Unlock()
		if g.players[b.ID] != nil {
			delete(g.players, b.ID)
			g.kicked[b.ID] = true
		}
		send(w, true)
	}))
	m.HandleFunc("/api/host/state", hostOnly(func(w http.ResponseWriter, r *http.Request) {
		var s hostState
		if !read(w, r, &s, 4<<20) {
			return
		}
		if len(s.Pub) == 0 {
			http.Error(w, "bad request", http.StatusBadRequest)
			return
		}
		g.Lock()
		defer g.Unlock()
		g.st, g.at = s, time.Now()
		send(w, true)
	}))

	m.HandleFunc("/api/join", func(w http.ResponseWriter, r *http.Request) {
		var b struct {
			ID, Name string
			Team     int
		}
		if !read(w, r, &b, 4096) {
			return
		}
		b.Name = cut(b.Name, 18)
		g.Lock()
		defer g.Unlock()
		p := g.players[b.ID]
		if len(b.ID) < 8 || len(b.ID) > 64 || b.Name == "" || b.Team < 0 || b.Team >= g.st.Teams || g.kicked[b.ID] || (p == nil && len(g.players) >= maxPlayers) {
			http.Error(w, "cannot join", http.StatusBadRequest)
			return
		}
		if p == nil {
			g.n++
			p = &player{id: b.ID, order: g.n}
			g.players[b.ID] = p
		}
		p.name, p.team, p.seen = b.Name, b.Team, time.Now()
		send(w, true)
	})
	m.HandleFunc("/api/state", func(w http.ResponseWriter, r *http.Request) {
		var b struct{ ID string }
		if !read(w, r, &b, 4096) {
			return
		}
		g.Lock()
		defer g.Unlock()
		o := map[string]any{"pub": g.st.Pub, "left": g.left(), "known": false, "kicked": g.kicked[b.ID], "me": nil, "res": nil}
		if p := g.players[b.ID]; p != nil && p.team < g.st.Teams {
			p.seen = time.Now()
			g.fresh(p)
			o["known"] = true
			o["me"] = map[string]any{"name": p.name, "team": p.team, "x": p.x, "final": p.final, "ask": p.ask}
			if v, ok := g.st.Res[b.ID]; ok {
				o["res"] = v
			}
		}
		send(w, o)
	})
	m.HandleFunc("/api/answer", func(w http.ResponseWriter, r *http.Request) {
		var b struct {
			ID, QK, X, N string
			Final, Ask   bool
		}
		if !read(w, r, &b, 4096) {
			return
		}
		b.X, b.N = cut(b.X, 60), cut(b.N, 80)
		g.Lock()
		defer g.Unlock()
		p := g.players[b.ID]
		if p == nil || p.team >= g.st.Teams {
			http.Error(w, "join first", http.StatusForbidden)
			return
		}
		p.seen = time.Now()
		g.fresh(p)
		if b.QK != g.st.QK || (g.st.Phase != "think" && (b.Final || g.st.Phase != "paused")) { // a pause must not lose what is being typed
			send(w, map[string]string{"is": "late"})
			return
		}
		if p.final { // an answer that was sent cannot change
			is := "yes"
			if p.ask {
				is = "ask"
			}
			send(w, map[string]string{"is": is})
			return
		}
		p.x = b.X
		if !b.Final || b.X == "" {
			send(w, map[string]string{"is": "no"})
			return
		}
		a, lv := find(g.st.Keys, b.N)
		switch {
		case lv == 2:
			p.final = true
			send(w, map[string]string{"is": "yes"})
		case b.Ask:
			p.final, p.ask = true, true
			send(w, map[string]string{"is": "ask"})
		case lv == 1:
			send(w, map[string]string{"is": "close", "fr": a.Fr, "en": a.En})
		default:
			send(w, map[string]string{"is": "no"})
		}
	})
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Cache-Control", "no-store")
		w.Header().Set("X-Content-Type-Options", "nosniff")
		m.ServeHTTP(w, r)
	})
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

func running(port int) bool {
	c := http.Client{Timeout: 700 * time.Millisecond}
	r, err := c.Get(fmt.Sprintf("http://127.0.0.1:%d/api/ping", port))
	if err != nil {
		return false
	}
	defer r.Body.Close()
	b, _ := io.ReadAll(io.LimitReader(r.Body, 64))
	return utf8.Valid(b) && string(b) == "scoutillion"
}

func main() {
	fmt.Println("\n  SCOUTILLION")
	// the port stays the same from one game to the next, because the browser keeps the questions typed by the chief per address
	for port := 8080; port < 8090; port++ {
		base := fmt.Sprintf("http://localhost:%d", port)
		l, err := net.Listen("tcp4", fmt.Sprintf(":%d", port))
		if err != nil {
			if running(port) {
				fmt.Printf("\n  Le jeu est deja ouvert : %s/host\n", base)
				open(base + "/host")
				time.Sleep(3 * time.Second)
				return
			}
			continue
		}
		fmt.Printf("\n  Ecran du jeu (sur ce PC) : %s/host\n", base)
		for _, a := range addresses(port) {
			fmt.Printf("  Telephones (%s) : %s\n", a.Name, a.URL)
		}
		fmt.Print("\n  Laisse cette fenetre ouverte pendant le jeu. Ferme-la pour arreter.\n")
		open(base + "/host")
		s := &http.Server{Handler: newGame().routes(port), ReadHeaderTimeout: 10 * time.Second, ReadTimeout: 30 * time.Second, IdleTimeout: 2 * time.Minute}
		fmt.Println("\n  Erreur :", s.Serve(l))
		return
	}
	fmt.Println("\n  Les ports 8080 a 8089 sont tous occupes. Ferme les autres programmes et recommence. (Entree pour quitter)")
	bufio.NewReader(os.Stdin).ReadString('\n')
}
