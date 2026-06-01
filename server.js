const express = require("express");
const session = require("express-session");
const path = require("path");
const db = require("./database");
const QRCode = require("qrcode");

const app = express();
const PORT = 3000;
const ADMIN_PASSWORD = "admin123";

app.set("view engine", "ejs");

app.use(express.urlencoded({ extended: true }));

app.use(session({
  secret: "athletefit-secret",
  resave: false,
  saveUninitialized: false
}));

app.use(express.static(path.join(__dirname, "public")));

app.get("/", (req, res) => {
  res.render("index");
});

app.get("/admin/login", (req, res) => {
  res.render("admin-login", { error: null });
});

app.post("/admin/login", (req, res) => {
  const password = req.body.password;

  if (password === ADMIN_PASSWORD) {
    req.session.isAdmin = true;
    return res.redirect("/admin");
  }

  res.render("admin-login", { error: "Неверный пароль" });
});

app.get("/admin/logout", (req, res) => {
  req.session.destroy(() => {
    res.redirect("/");
  });
});

app.get("/admin", (req, res) => {
  if (!req.session.isAdmin) {
    return res.redirect("/admin/login");
  }

  db.get("SELECT COUNT(*) AS count FROM users", [], (err, usersCount) => {
    db.get("SELECT COUNT(*) AS count FROM visits", [], (err, visitsCount) => {
      db.get("SELECT COUNT(*) AS count FROM users WHERE expires >= date('now')", [], (err, activeCount) => {
        res.render("admin", {
          usersCount: usersCount.count,
          visitsCount: visitsCount.count,
          activeCount: activeCount.count
        });
      });
    });
  });
});

app.get("/users", (req, res) => {
  const search = req.query.search || "";

  db.all(
    "SELECT * FROM users WHERE name LIKE ? OR email LIKE ? ORDER BY id DESC",
    [`%${search}%`, `%${search}%`],
    (err, users) => {
      res.render("users", { users, search });
    }
  );
});

app.post("/users/add", (req, res) => {
  const { name, email, membership, expires } = req.body;
  const qrCode = "AF-" + Math.random().toString(36).substring(2, 10).toUpperCase();

  db.run(
    "INSERT INTO users (name, email, membership, expires, qrCode) VALUES (?, ?, ?, ?, ?)",
    [name, email, membership, expires, qrCode],
    () => {
      res.redirect("/users");
    }
  );
});

app.post("/users/delete/:id", (req, res) => {
  db.run("DELETE FROM visits WHERE userId = ?", [req.params.id], () => {
    db.run("DELETE FROM users WHERE id = ?", [req.params.id], () => {
      res.redirect("/users");
    });
  });
});

app.get("/users/edit/:id", (req, res) => {
  db.get("SELECT * FROM users WHERE id = ?", [req.params.id], (err, user) => {
    res.render("edit-user", { user });
  });
});

app.post("/users/edit/:id", (req, res) => {
  const { name, email, membership, expires } = req.body;

  db.run(
    "UPDATE users SET name = ?, email = ?, membership = ?, expires = ? WHERE id = ?",
    [name, email, membership, expires, req.params.id],
    () => {
      res.redirect("/users");
    }
  );
});

app.post("/users/visit/:id", (req, res) => {
  const date = new Date().toLocaleString();

  db.run(
    "INSERT INTO visits (userId, date) VALUES (?, ?)",
    [req.params.id, date],
    () => {
      res.redirect("/users");
    }
  );
});

app.get("/client/login", (req, res) => {
  res.render("client-login", { error: null });
});

app.post("/client/login", (req, res) => {
  const email = req.body.email;

  db.get("SELECT * FROM users WHERE email = ?", [email], (err, user) => {
    if (!user) {
      return res.render("client-login", {
        error: "Пользователь с таким email не найден"
      });
    }

    res.redirect("/client/code/" + user.id);
  });
});

app.get("/client/code/:id", (req, res) => {
  res.render("client-code", {
    userId: req.params.id,
    error: null
  });
});

app.post("/client/code/:id", (req, res) => {
  const code = req.body.code;

  if (!code || code.length < 3) {
    return res.render("client-code", {
      userId: req.params.id,
      error: "Введите код из SMS или почты"
    });
  }

  res.redirect("/client/" + req.params.id);
});

app.get("/client/:id", (req, res) => {
  db.get("SELECT * FROM users WHERE id = ?", [req.params.id], async (err, user) => {
    const qrImage = await QRCode.toDataURL(user.qrCode);

    db.all(
      "SELECT * FROM visits WHERE userId = ? ORDER BY id DESC",
      [req.params.id],
      (err, visits) => {
        res.render("client", {
          user,
          qrImage,
          calories: null,
          visits
        });
      }
    );
  });
});

app.post("/client/:id/calories", (req, res) => {
  const weight = Number(req.body.weight);
  const height = Number(req.body.height);
  const age = Number(req.body.age);
  const goal = req.body.goal;

  let calories = 10 * weight + 6.25 * height - 5 * age + 5;

  if (goal === "lose") calories -= 300;
  if (goal === "gain") calories += 300;

  db.get("SELECT * FROM users WHERE id = ?", [req.params.id], async (err, user) => {
    const qrImage = await QRCode.toDataURL(user.qrCode);

    db.all(
      "SELECT * FROM visits WHERE userId = ? ORDER BY id DESC",
      [req.params.id],
      (err, visits) => {
        res.render("client", {
          user,
          qrImage,
          calories: Math.round(calories),
          visits
        });
      }
    );
  });
});

app.get("/attendance", (req, res) => {
  db.all(`
    SELECT visits.id, visits.date, users.name, users.email
    FROM visits
    JOIN users ON visits.userId = users.id
    ORDER BY visits.id DESC
  `, [], (err, visits) => {
    if (err) {
      console.log(err);
      return res.render("attendance", { visits: [] });
    }

    res.render("attendance", { visits });
  });
});

app.get("/stats", (req, res) => {
  db.all(`
    SELECT date, COUNT(*) as count
    FROM visits
    GROUP BY date
    ORDER BY id DESC
    LIMIT 7
  `, [], (err, rows) => {
    res.render("stats", { rows });
  });
});

app.get("/about", (req, res) => {
  res.render("about");
});

app.listen(PORT, () => {
  console.log(`Сервер запущен: http://localhost:${PORT}`);
});