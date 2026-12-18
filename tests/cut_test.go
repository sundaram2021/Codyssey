package walkthrough

import (
    "strings"
    "testing"
)

func TestFilmExample(t *testing.T) {
    examples := []struct {
        input, sep string
        at int
        before, after string
        found bool
    }{
        {"host:port:extra", ":", 4, "host", "port:extra", true},
        {"host:", ":", 4, "host", "", true},
        {"host", ":", -1, "host", "", false},
        {"host", "", 0, "", "host", true},
        {"é:go", ":", 2, "é", "go", true},
    }
    for _, e := range examples {
        before, after, found := strings.Cut(e.input, e.sep)
        if strings.Index(e.input,e.sep)!=e.at || before!=e.before || after!=e.after || found!=e.found {
            t.Errorf("Cut(%q, %q) returned %q, %q, %v",e.input,e.sep,before,after,found)
        }
    }
}
