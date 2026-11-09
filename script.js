(function () {
  var KEY = "storyshare:v1",
    app = document.getElementById("app");
  var MOODS = [
    "✨ inspired to do stuf",
    "😊 happy",
    "🌊 adventurous",
    "😭 cried laughing",
    "😢 reflected on my life decisions to get here",
    "😤 frustrated",
    "🤣 laughed so hard i lost my appetite",
    "🤬 ragequit on my existence",
    "😭 sad",
  ];
  var posts = [],
    open = {},
    draft = { title: "", body: "", mood: MOODS[0] };
  try {
    var raw = localStorage.getItem(KEY);
    if (raw) posts = JSON.parse(raw) || [];
  } catch (e) {}
  function save() {
    try {
      localStorage.setItem(KEY, JSON.stringify(posts));
    } catch (e) {}
  }
  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c];
    });
  }
  function uid() {
    return Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  }
  function ago(t) {
    var s = Math.floor((Date.now() - t) / 1000);
    if (s < 60) return "just now";
    if (s < 3600) return Math.floor(s / 60) + " min ago";
    if (s < 86400) return Math.floor(s / 3600) + " h ago";
    return new Date(t).toLocaleDateString();
  }

  function render() {
    var h =
      '<div class="card"><input id="t" maxlength="120" placeholder="Give your story a title" value="' +
      esc(draft.title) +
      '">';
    h +=
      '<textarea id="b" placeholder="What happened? How did it feel?">' +
      esc(draft.body) +
      "</textarea>";
    h +=
      '<div class="row"><select id="m">' +
      MOODS.map(function (m) {
        return (
          "<option" +
          (m === draft.mood ? " selected" : "") +
          ">" +
          m +
          "</option>"
        );
      }).join("") +
      "</select>";
    h +=
      '<button id="pub" style="white-space:nowrap;height:44px">Publish</button></div></div>';
    if (!posts.length)
      h +=
        '<div class="empty">No stories yet — write your first one above.</div>';
    posts
      .slice()
      .sort(function (a, b) {
        return b.createdAt - a.createdAt;
      })
      .forEach(function (p) {
        var cs = p.comments || [];
        h +=
          '<article class="card post"><div class="meta"><span>' +
          ago(p.createdAt) +
          '</span><span class="mood">' +
          esc(p.mood) +
          "</span></div>";
        h += "<h2>" + esc(p.title) + "</h2><p>" + esc(p.body) + "</p>";
        h +=
          '<div class="actions"><button class="ghost' +
          (p.liked ? " on" : "") +
          '" data-like="' +
          p.id +
          '">' +
          (p.liked ? "♥" : "♡") +
          " Favorite</button>";
        h +=
          '<button class="ghost" data-toggle="' +
          p.id +
          '">💬 ' +
          cs.length +
          '</button><span class="spacer"></span>';
        h +=
          '<button class="ghost" data-del="' + p.id + '">Delete</button></div>';
        if (open[p.id]) {
          h += '<div class="comments">';
          cs.forEach(function (c, i) {
            h +=
              '<div class="comment">' +
              esc(c) +
              '<span class="x" data-delc="' +
              p.id +
              ":" +
              i +
              '">✕</span></div>';
          });
          h +=
            '<div class="row" style="margin-top:8px"><input id="c-' +
            p.id +
            '" maxlength="500" placeholder="Add a note…" style="margin:0"><button data-send="' +
            p.id +
            '">Add</button></div></div>';
        }
        h += "</article>";
      });
    var ae = document.activeElement,
      id = ae && ae.id,
      v = ae && ae.value,
      pos = ae && ae.selectionStart;
    app.innerHTML = h;
    if (id) {
      var el = document.getElementById(id);
      if (el) {
        el.value = v;
        el.focus();
        try {
          el.setSelectionRange(pos, pos);
        } catch (e) {}
      }
    }
  }
  function find(id) {
    return posts.filter(function (p) {
      return p.id === id;
    })[0];
  }

  app.addEventListener("input", function (e) {
    if (e.target.id === "t") draft.title = e.target.value;
    if (e.target.id === "b") draft.body = e.target.value;
  });
  app.addEventListener("change", function (e) {
    if (e.target.id === "m") draft.mood = e.target.value;
  });
  app.addEventListener("click", function (e) {
    var t = e.target,
      d = t.dataset || {};
    if (t.id === "pub") {
      var ti = draft.title.trim(),
        bo = draft.body.trim();
      if (!ti || !bo) {
        alert("Add a title and a story first.");
        return;
      }
      posts.push({
        id: uid(),
        title: ti,
        body: bo,
        mood: draft.mood,
        createdAt: Date.now(),
        liked: false,
        comments: [],
      });
      draft.title = "";
      draft.body = "";
      save();
      render();
    } else if (d.like) {
      var p = find(d.like);
      p.liked = !p.liked;
      save();
      render();
    } else if (d.toggle) {
      open[d.toggle] = !open[d.toggle];
      render();
    } else if (d.send) {
      var i = document.getElementById("c-" + d.send),
        x = i.value.trim();
      if (!x) return;
      var q = find(d.send);
      q.comments = (q.comments || []).concat(x);
      save();
      render();
    } else if (d.delc) {
      var a = d.delc.split(":"),
        r = find(a[0]);
      r.comments.splice(+a[1], 1);
      save();
      render();
    } else if (d.del) {
      if (confirm("Delete this story?")) {
        posts = posts.filter(function (p) {
          return p.id !== d.del;
        });
        save();
        render();
      }
    }
  });
  app.addEventListener("keydown", function (e) {
    if (e.key === "Enter" && e.target.id && e.target.id.indexOf("c-") === 0) {
      var b = app.querySelector('[data-send="' + e.target.id.slice(2) + '"]');
      if (b) b.click();
    }
  });
  render();
})();
