(function () {
  var app = document.getElementById("app");
  var MOODS = [
    "✨ Inspired",
    "😊 Happy",
    "🌊 Adventurous",
    "😌 Calm",
    "😢 Reflective",
    "😤 Frustrated",
  ];
  var posts = [],
    open = {},
    draft = { title: "", body: "", mood: MOODS[0] };
  var ACC = "storyshare:accounts",
    cur = null,
    mode = "login",
    authErr = "",
    ld = { u: "", p: "" };
  function sget() {
    try {
      return sessionStorage.getItem("storyshare:cur");
    } catch (e) {
      return null;
    }
  }
  function sset(v) {
    try {
      v
        ? sessionStorage.setItem("storyshare:cur", v)
        : sessionStorage.removeItem("storyshare:cur");
    } catch (e) {}
  }
  function accounts() {
    try {
      return JSON.parse(localStorage.getItem(ACC)) || {};
    } catch (e) {
      return {};
    }
  }
  function saveAcc(a) {
    try {
      localStorage.setItem(ACC, JSON.stringify(a));
    } catch (e) {}
  }
  async function hashPw(pw, salt) {
    var b = await crypto.subtle.digest(
      "SHA-256",
      new TextEncoder().encode(salt + ":" + pw),
    );
    return Array.from(new Uint8Array(b))
      .map(function (x) {
        return x.toString(16).padStart(2, "0");
      })
      .join("");
  }
  function loadPosts() {
    posts = [];
    try {
      var raw = localStorage.getItem("storyshare:posts:" + cur);
      if (raw) posts = JSON.parse(raw) || [];
    } catch (e) {}
  }
  async function doAuth() {
    var u = ld.u.trim().toLowerCase(),
      p = ld.p,
      a = accounts();
    if (!u || p.length < 4) {
      authErr = "Enter a username and a password of at least 4 characters.";
      render();
      return;
    }
    try {
      if (mode === "signup") {
        if (a[u]) {
          authErr = "That username is already taken.";
          render();
          return;
        }
        if (!Object.keys(a).length) {
          try {
            var old = localStorage.getItem("storyshare:v1");
            if (old) localStorage.setItem("storyshare:posts:" + u, old);
          } catch (e) {}
        }
        var salt = uid();
        a[u] = { salt: salt, hash: await hashPw(p, salt) };
        saveAcc(a);
      } else {
        var ok = a[u] && a[u].hash === (await hashPw(p, a[u].salt));
        if (!ok) {
          authErr = "Wrong username or password.";
          render();
          return;
        }
      }
    } catch (e) {
      authErr = "Couldn’t sign in on this browser.";
      render();
      return;
    }
    cur = u;
    sset(u);
    ld.p = "";
    authErr = "";
    loadPosts();
    render();
  }
  function logout() {
    cur = null;
    sset(null);
    posts = [];
    mode = "login";
    render();
  }
  function renderLogin() {
    var su = mode === "signup";
    var h =
      '<div class="card login"><h2 style="margin:0 0 12px">' +
      (su ? "Create your account" : "Log in") +
      "</h2>";
    h +=
      '<input id="u" autocomplete="username" placeholder="Username" value="' +
      esc(ld.u) +
      '">';
    h +=
      '<input id="p" type="password" autocomplete="' +
      (su ? "new-password" : "current-password") +
      '" placeholder="Password" value="' +
      esc(ld.p) +
      '">';
    if (authErr) h += '<div class="err">' + esc(authErr) + "</div>";
    h +=
      '<button id="auth" style="width:100%">' +
      (su ? "Sign up" : "Log in") +
      "</button>";
    h +=
      '<p class="note" style="padding:14px 0 0">' +
      (su
        ? 'Already have an account? <button class="ghost" data-mode="login">Log in</button>'
        : 'New here? <button class="ghost" data-mode="signup">Create an account</button>') +
      "</p>";
    h +=
      '<p class="note" style="padding:0;font-size:.78rem">Accounts are stored in this browser only.</p></div>';
    var ae = document.activeElement,
      id = ae && ae.id,
      v = ae && ae.value,
      pos = ae && ae.selectionStart;
    app.innerHTML = h;
    if (id === "u" || id === "p") {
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
  cur = sget();
  if (cur && !accounts()[cur]) cur = null;
  if (cur) loadPosts();
  if (!Object.keys(accounts()).length) mode = "signup";
  function save() {
    try {
      localStorage.setItem("storyshare:posts:" + cur, JSON.stringify(posts));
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
    if (!cur) {
      renderLogin();
      return;
    }
    renderApp();
  }
  function renderApp() {
    var h =
      '<div class="meta" style="justify-content:space-between;margin-top:14px"><span>Signed in as <b>' +
      esc(cur) +
      '</b></span><button class="ghost" data-logout="1">Log out</button></div><div class="card"><input id="t" maxlength="120" placeholder="Give your story a title" value="' +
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
    if (e.target.id === "u") ld.u = e.target.value;
    if (e.target.id === "p") ld.p = e.target.value;
    if (e.target.id === "t") draft.title = e.target.value;
    if (e.target.id === "b") draft.body = e.target.value;
  });
  app.addEventListener("change", function (e) {
    if (e.target.id === "m") draft.mood = e.target.value;
  });
  app.addEventListener("click", function (e) {
    var t = e.target,
      d = t.dataset || {};
    if (t.id === "auth") {
      doAuth();
      return;
    }
    if (d.logout) {
      logout();
      return;
    }
    if (d.mode) {
      mode = d.mode;
      authErr = "";
      render();
      return;
    }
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
    if (e.key === "Enter" && (e.target.id === "u" || e.target.id === "p")) {
      doAuth();
      return;
    }
    if (e.key === "Enter" && e.target.id && e.target.id.indexOf("c-") === 0) {
      var b = app.querySelector('[data-send="' + e.target.id.slice(2) + '"]');
      if (b) b.click();
    }
  });
  render();
})();
