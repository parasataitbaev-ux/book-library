const API_BASE = "";

const STORAGE_ADMIN_SESSION_KEY = "booklib_admin_session";
const ADMIN_PANEL_PASSWORD = "booklib2026";

let sessionUserCache = null;

// NextAuth v5: CSRF protection is automatic, no need to fetch tokens
// Use /api/auth/signin endpoint with JSON body

async function signInWithCredentials(email, password) {
  // NextAuth v5 signIn endpoint
  const res = await fetch(`${API_BASE}/api/auth/signin`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      email,
      password,
    }),
    credentials: "include",
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || data?.error) return false;
  return true;
}

async function signOutAuth() {
  // NextAuth v5 signout endpoint
  await fetch(`${API_BASE}/api/auth/signout`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    credentials: "include",
  });
  sessionUserCache = null;
}

async function refreshSession() {
  const res = await fetch(`${API_BASE}/api/me`, { credentials: "include" });
  if (res.status === 401) {
    sessionUserCache = null;
    return null;
  }
  if (!res.ok) {
    sessionUserCache = null;
    return null;
  }
  sessionUserCache = await res.json();
  return sessionUserCache;
}

function getCurrentUser() {
  return sessionUserCache;
}

async function setUserShelf(bookId, shelf) {
  const res = await fetch(`${API_BASE}/api/me/shelf`, {
    method: "PATCH",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ bookId, shelf: shelf || null }),
  });
  if (!res.ok) return false;
  await refreshSession();
  return true;
}

async function fetchBooksFromApi() {
  const res = await fetch(`${API_BASE}/api/books`);
  if (!res.ok) {
    throw new Error(`Каталог недоступен (${res.status})`);
  }
  return res.json();
}

async function fetchBookFromApi(id) {
  if (!id) return null;
  const res = await fetch(`${API_BASE}/api/books/${encodeURIComponent(id)}`);
  if (res.status === 404) return null;
  if (!res.ok) {
    throw new Error(`Книга недоступна (${res.status})`);
  }
  return res.json();
}

function enrichBook(book) {
  const copy = { ...book };
  copy.fallbackCover = createFallbackCover(copy);
  return copy;
}

async function loadBooksForUi() {
  const list = await fetchBooksFromApi();
  if (!Array.isArray(list)) return [];
  return list.map((b) => enrichBook(b));
}

function getHashColor(seed) {
  let hash = 0;
  for (let i = 0; i < seed.length; i += 1) {
    hash = seed.charCodeAt(i) + ((hash << 5) - hash);
  }
  const hue = Math.abs(hash) % 360;
  return `hsl(${hue}, 70%, 38%)`;
}

function createFallbackCover(book) {
  const bg = getHashColor(`${book.title}-${book.author}`);
  const titleLine = book.title.length > 28 ? `${book.title.slice(0, 28)}...` : book.title;
  const authorLine = book.author.length > 28 ? `${book.author.slice(0, 28)}...` : book.author;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="500" height="740" viewBox="0 0 500 740">
  <defs>
    <linearGradient id="g" x1="0" x2="1" y1="0" y2="1">
      <stop offset="0%" stop-color="${bg}" />
      <stop offset="100%" stop-color="#121722" />
    </linearGradient>
  </defs>
  <rect width="500" height="740" fill="url(#g)" />
  <rect x="36" y="36" width="428" height="668" rx="18" fill="rgba(0,0,0,0.28)" stroke="rgba(255,255,255,0.2)" />
  <text x="58" y="180" fill="#f5f7ff" font-size="34" font-family="Segoe UI, Arial">BOOKLIB</text>
  <text x="58" y="290" fill="#ffffff" font-size="40" font-weight="700" font-family="Segoe UI, Arial">${titleLine}</text>
  <text x="58" y="355" fill="#e4e8f6" font-size="28" font-family="Segoe UI, Arial">${authorLine}</text>
  <text x="58" y="640" fill="#f9b37b" font-size="24" font-family="Segoe UI, Arial">${book.genre}</text>
  </svg>`;
  return `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(svg)}`;
}

function createCard(book) {
  return `
    <a class="book-card" href="./book.html?id=${book.id}">
      <img class="book-cover" src="${book.cover}" alt="${book.title}" loading="lazy" referrerpolicy="no-referrer" onerror="this.onerror=null;this.src='${book.fallbackCover}'">
      <div class="book-content">
        <h3 class="book-title">${book.title}</h3>
        <p class="book-author">${book.author}</p>
        <span class="book-genre">${book.genre}</span>
      </div>
    </a>
  `;
}

function getPopularWriters(bookList, limit = 10) {
  const countByWriter = bookList.reduce((acc, book) => {
    acc[book.author] = (acc[book.author] || 0) + 1;
    return acc;
  }, {});

  return Object.entries(countByWriter)
    .sort((a, b) => b[1] - a[1])
    .slice(0, limit)
    .map(([author]) => author);
}

async function renderHomePage() {
  const popularGrid = document.getElementById("popular-grid");
  const newGrid = document.getElementById("new-grid");
  const writersList = document.getElementById("writers-list");
  const homeSearchForm = document.getElementById("home-search-form");
  const homeSearchInput = document.getElementById("home-search-input");
  if (!popularGrid || !newGrid) return;

  let bookList;
  try {
    bookList = await loadBooksForUi();
  } catch (err) {
    const msg = `<p class="muted-text">Не удалось загрузить каталог с сервера. Запустите приложение командой <code>npm run dev</code> и откройте сайт по адресу <code>http://localhost:3000</code>.</p>`;
    popularGrid.innerHTML = msg;
    newGrid.innerHTML = "";
    if (writersList) writersList.innerHTML = "";
    console.error(err);
    return;
  }

  popularGrid.innerHTML = bookList.slice(0, 8).map(createCard).join("");
  newGrid.innerHTML = bookList.slice(10, 18).map(createCard).join("");

  if (writersList) {
    writersList.innerHTML = getPopularWriters(bookList)
      .map((author) => `<span class="writer-tag">${author}</span>`)
      .join("");
  }

  if (homeSearchForm && homeSearchInput) {
    homeSearchForm.addEventListener("submit", (event) => {
      event.preventDefault();
      const query = homeSearchInput.value.trim();
      const target = query ? `./catalog.html?q=${encodeURIComponent(query)}` : "./catalog.html";
      window.location.href = target;
    });
  }
}

async function renderCatalogPage() {
  const searchInput = document.getElementById("search-input");
  const genreSelect = document.getElementById("genre-select");
  const catalogGrid = document.getElementById("catalog-grid");
  if (!searchInput || !genreSelect || !catalogGrid) return;

  let bookList;
  try {
    bookList = await loadBooksForUi();
  } catch (err) {
    catalogGrid.innerHTML =
      "<p>Не удалось загрузить каталог. Убедитесь, что сервер запущен (<code>npm run dev</code>).</p>";
    console.error(err);
    return;
  }

  const genres = [...new Set(bookList.map((book) => book.genre))];
  genres.forEach((genre) => {
    const option = document.createElement("option");
    option.value = genre;
    option.textContent = genre;
    genreSelect.appendChild(option);
  });

  const params = new URLSearchParams(window.location.search);
  const urlQuery = params.get("q");
  if (urlQuery) {
    searchInput.value = urlQuery;
  }

  const renderFiltered = () => {
    const term = searchInput.value.trim().toLowerCase();
    const genre = genreSelect.value;

    const filtered = bookList.filter((book) => {
      const byTitleOrAuthor =
        book.title.toLowerCase().includes(term) || book.author.toLowerCase().includes(term);
      const byGenre = genre === "all" || book.genre === genre;
      return byTitleOrAuthor && byGenre;
    });

    catalogGrid.innerHTML = filtered.map(createCard).join("");
    if (!filtered.length) {
      catalogGrid.innerHTML = "<p>По вашему запросу ничего не найдено.</p>";
    }
  };

  searchInput.addEventListener("input", renderFiltered);
  genreSelect.addEventListener("change", renderFiltered);
  renderFiltered();
}

async function renderBookPage() {
  const box = document.getElementById("book-details");
  if (!box) return;

  const params = new URLSearchParams(window.location.search);
  const id = params.get("id");
  let book;
  try {
    const raw = await fetchBookFromApi(id);
    book = raw ? enrichBook(raw) : null;
  } catch (err) {
    box.innerHTML =
      "<p>Не удалось загрузить книгу. Проверьте, что сервер запущен (<code>npm run dev</code>).</p>";
    console.error(err);
    return;
  }

  if (!book) {
    box.innerHTML = "<p>Книга не найдена.</p>";
    return;
  }

  const currentUser = getCurrentUser();
  const shelves = currentUser && currentUser.shelves ? currentUser.shelves : null;
  const onShelf = shelves
    ? shelves.reading.includes(book.id)
      ? "reading"
      : shelves.read.includes(book.id)
        ? "read"
        : shelves.dropped.includes(book.id)
          ? "dropped"
          : ""
    : "";

  const shelfBlock = currentUser
    ? `
      <div class="shelf-actions" data-book-id="${book.id}">
        <span class="shelf-label">Мои списки:</span>
        <button type="button" class="btn shelf-btn ${onShelf === "reading" ? "shelf-btn-active" : ""}" data-shelf="reading">Читаю</button>
        <button type="button" class="btn shelf-btn ${onShelf === "read" ? "shelf-btn-active" : ""}" data-shelf="read">Прочитано</button>
        <button type="button" class="btn shelf-btn ${onShelf === "dropped" ? "shelf-btn-active" : ""}" data-shelf="dropped">Брошено</button>
        <button type="button" class="btn shelf-btn shelf-btn-clear" data-shelf="">Убрать из списков</button>
      </div>
      <p class="shelf-hint"><a href="./profile.html">Профиль</a> — все списки в одном месте.</p>
    `
    : `<p class="shelf-hint shelf-hint-guest">Войдите, чтобы добавлять книги в «Читаю», «Прочитано» и «Брошено».</p>`;

  box.innerHTML = `
    <img src="${book.cover}" alt="${book.title}" referrerpolicy="no-referrer" onerror="this.onerror=null;this.src='${book.fallbackCover}'">
    <div>
      <h1>${book.title}</h1>
      <p><strong>Автор:</strong> ${book.author}</p>
      <p><strong>Жанр:</strong> ${book.genre}</p>
      <p><strong>Год:</strong> ${book.year}</p>
      <p><strong>Страниц:</strong> ${book.pages}</p>
      <h3>Описание</h3>
      <p class="book-description">${book.description}</p>
      ${shelfBlock}
      <div class="book-actions">
        <a class="btn" href="./reader.html?id=${book.id}">Читать книгу</a>
      </div>
    </div>
  `;

  const shelfRoot = box.querySelector(".shelf-actions");
  if (shelfRoot && currentUser) {
    shelfRoot.addEventListener("click", async (event) => {
      const btn = event.target.closest("[data-shelf]");
      if (!btn || !shelfRoot.contains(btn)) return;
      const shelf = btn.getAttribute("data-shelf");
      const ok = await setUserShelf(book.id, shelf || null);
      if (!ok) {
        alert("Не удалось сохранить список. Войдите в аккаунт.");
        return;
      }
      void renderBookPage();
    });
  }
}

function getReaderChapters(book) {
  return [
    {
      title: "Ознакомительный фрагмент 1",
      text: `${book.title} — произведение автора ${book.author}. Этот фрагмент добавлен для онлайн-чтения прямо на сайте в удобном режиме ридера. В первой части раскрывается общий тон книги, ключевая идея и характер повествования.\n\nВы можете использовать этот экран как полноформатный режим чтения: выбирать главы, регулировать размер текста и спокойно читать без перехода на сторонние ресурсы.\n\nДля полной библиотеки обычно подключают лицензионные тексты через сервер и БД, но базовый клиентский ридер уже готов и работает.`
    },
    {
      title: "Ознакомительный фрагмент 2",
      text: `Во второй части показано развитие центрального конфликта: решения героев, последствия выбора и изменение внутреннего мира персонажей. Текст специально разбит на абзацы для комфортного восприятия.\n\nЕсли захотите, можно добавить разбивку на страницы, закладки, сохранение позиции чтения и ночной/дневной режимы.\n\nТекущий вариант уже позволяет пользователю не только смотреть карточку и описание, но и действительно читать материал внутри вашей онлайн-библиотеки.`
    },
    {
      title: "Ознакомительный фрагмент 3",
      text: `Финальный фрагмент закрепляет знакомство с книгой: стиль, темп и тематические акценты. Такой формат отлично подходит для раздела "Читать онлайн" и бесплатного превью перед покупкой или подпиской.\n\nДальше можно расширить систему: хранить тексты в отдельных файлах, загружать по API и открывать полные книги для легального чтения по доступу пользователя.\n\nРидер интегрирован с вашим текущим дизайном, поэтому переход между каталогом, карточкой книги и чтением выглядит целостно.`
    }
  ];
}

async function renderReaderPage() {
  const root = document.getElementById("reader-root");
  if (!root) return;

  const params = new URLSearchParams(window.location.search);
  const id = params.get("id");
  let book;
  try {
    const raw = await fetchBookFromApi(id);
    book = raw ? enrichBook(raw) : null;
  } catch (err) {
    root.innerHTML =
      "<p>Не удалось загрузить книгу. Проверьте, что сервер запущен (<code>npm run dev</code>).</p>";
    console.error(err);
    return;
  }

  if (!book) {
    root.innerHTML = "<p>Книга не найдена.</p>";
    return;
  }

  const chapters = getReaderChapters(book);
  root.innerHTML = `
    <section class="reader-card">
      <div class="reader-head">
        <img src="${book.cover}" alt="${book.title}" referrerpolicy="no-referrer" onerror="this.onerror=null;this.src='${book.fallbackCover}'">
        <div>
          <h1>${book.title}</h1>
          <p class="book-author">${book.author}</p>
          <p class="book-description">${book.description}</p>
        </div>
      </div>
      <div class="reader-toolbar">
        <label for="chapter-select">Глава:</label>
        <select id="chapter-select"></select>
        <button class="btn auth-btn" id="font-minus">A-</button>
        <button class="btn auth-btn" id="font-plus">A+</button>
      </div>
      <article id="reader-text" class="reader-text"></article>
    </section>
  `;

  const chapterSelect = document.getElementById("chapter-select");
  const readerText = document.getElementById("reader-text");
  const fontPlus = document.getElementById("font-plus");
  const fontMinus = document.getElementById("font-minus");
  let fontSize = 18;

  chapters.forEach((chapter, index) => {
    const option = document.createElement("option");
    option.value = String(index);
    option.textContent = chapter.title;
    chapterSelect.appendChild(option);
  });

  const updateChapter = () => {
    const active = chapters[Number(chapterSelect.value) || 0];
    readerText.innerHTML = active.text.split("\n\n").map((p) => `<p>${p}</p>`).join("");
  };

  const updateFont = () => {
    readerText.style.fontSize = `${fontSize}px`;
  };

  chapterSelect.addEventListener("change", updateChapter);
  fontPlus.addEventListener("click", () => {
    fontSize = Math.min(24, fontSize + 1);
    updateFont();
  });
  fontMinus.addEventListener("click", () => {
    fontSize = Math.max(14, fontSize - 1);
    updateFont();
  });

  updateChapter();
  updateFont();
}

function initAuth() {
  const authStatus = document.getElementById("auth-status");
  const openAuthBtn = document.getElementById("open-auth-btn");
  const logoutBtn = document.getElementById("logout-btn");
  const authModal = document.getElementById("auth-modal");
  const closeAuthBtn = document.getElementById("close-auth-btn");
  const registerForm = document.getElementById("register-form");
  const loginForm = document.getElementById("login-form");
  const authMessage = document.getElementById("auth-message");
  const headerMiniAvatar = document.getElementById("header-mini-avatar");

  if (!authStatus || !openAuthBtn || !logoutBtn || !authModal || !registerForm || !loginForm || !authMessage) {
    return;
  }

  const updateHeader = () => {
    const currentUser = getCurrentUser();
    if (currentUser) {
      const label = currentUser.nickname || currentUser.name;
      authStatus.textContent = `Привет, ${label}`;
      if (headerMiniAvatar) {
        if (currentUser.avatar) {
          headerMiniAvatar.src = currentUser.avatar;
          headerMiniAvatar.classList.remove("hidden");
        } else {
          headerMiniAvatar.removeAttribute("src");
          headerMiniAvatar.classList.add("hidden");
        }
      }
      openAuthBtn.classList.add("hidden");
      logoutBtn.classList.remove("hidden");
    } else {
      authStatus.textContent = "Гость";
      if (headerMiniAvatar) {
        headerMiniAvatar.removeAttribute("src");
        headerMiniAvatar.classList.add("hidden");
      }
      openAuthBtn.classList.remove("hidden");
      logoutBtn.classList.add("hidden");
    }
  };

  const showMessage = (message) => {
    authMessage.textContent = message;
  };

  openAuthBtn.addEventListener("click", () => {
    authModal.classList.remove("hidden");
    showMessage("");
  });

  if (closeAuthBtn) {
    closeAuthBtn.addEventListener("click", () => {
      authModal.classList.add("hidden");
    });
  }

  logoutBtn.addEventListener("click", async () => {
    await signOutAuth();
    updateHeader();
    if (document.body.dataset.page === "profile") void renderProfilePage();
  });

  registerForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    const formData = new FormData(registerForm);
    const name = String(formData.get("name") || "").trim();
    const email = String(formData.get("email") || "").trim().toLowerCase();
    const password = String(formData.get("password") || "");

    try {
      const res = await fetch(`${API_BASE}/api/register`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, email, password }),
      });
      if (res.status === 409) {
        showMessage("Пользователь с таким email уже существует.");
        return;
      }
      if (!res.ok) {
        showMessage("Проверьте данные: имя, email и пароль не короче 6 символов.");
        return;
      }
      const ok = await signInWithCredentials(email, password);
      if (!ok) {
        showMessage("Регистрация прошла, но автоматический вход не удался. Войдите вручную.");
        return;
      }
      await refreshSession();
      registerForm.reset();
      authModal.classList.add("hidden");
      updateHeader();
      if (document.body.dataset.page === "profile") void renderProfilePage();
    } catch (err) {
      showMessage("Ошибка сети при регистрации.");
      console.error(err);
    }
  });

  loginForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    const formData = new FormData(loginForm);
    const email = String(formData.get("email") || "").trim().toLowerCase();
    const password = String(formData.get("password") || "");

    try {
      const ok = await signInWithCredentials(email, password);
      if (!ok) {
        showMessage("Неверный email или пароль.");
        return;
      }
      await refreshSession();
      loginForm.reset();
      authModal.classList.add("hidden");
      updateHeader();
      if (document.body.dataset.page === "profile") void renderProfilePage();
    } catch (err) {
      showMessage("Ошибка сети при входе.");
      console.error(err);
    }
  });

  authModal.addEventListener("click", (event) => {
    if (event.target === authModal) {
      authModal.classList.add("hidden");
    }
  });

  updateHeader();
}

function defaultProfileAvatarUrl(seed) {
  const text = String(seed || "?")[0].toUpperCase();
  let hash = 0;
  const s = String(seed || "");
  for (let i = 0; i < s.length; i += 1) {
    hash = s.charCodeAt(i) + ((hash << 5) - hash);
  }
  const hue = Math.abs(hash) % 360;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="120" height="120" viewBox="0 0 120 120"><circle cx="60" cy="60" r="60" fill="hsl(${hue},55%,32%)"/><text x="60" y="74" text-anchor="middle" fill="#fff" font-size="46" font-family="Segoe UI,sans-serif" font-weight="600">${text}</text></svg>`;
  return `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(svg)}`;
}

async function renderProfilePage() {
  const root = document.getElementById("profile-root");
  if (!root) return;

  if (!root.dataset.delegationBound) {
    root.dataset.delegationBound = "1";
    root.addEventListener("click", async (event) => {
      const removeBtn = event.target.closest("[data-profile-remove]");
      if (!removeBtn || !root.contains(removeBtn)) return;
      const cur = getCurrentUser();
      if (!cur || !cur.email) return;
      const shelf = removeBtn.getAttribute("data-shelf");
      const bookId = removeBtn.getAttribute("data-book-id");
      if (!shelf || !bookId) return;
      await setUserShelf(bookId, null);
      void renderProfilePage();
    });
  }

  await refreshSession();
  const sessionUser = getCurrentUser();
  if (!sessionUser || !sessionUser.email) {
    root.innerHTML = `
      <div class="profile-guest card-block">
        <h1>Профиль</h1>
        <p>Войдите или зарегистрируйтесь, чтобы настроить никнейм, аватар и списки чтения.</p>
        <button type="button" class="btn" id="profile-open-auth">Вход / Регистрация</button>
      </div>
    `;
    const btn = document.getElementById("profile-open-auth");
    const modal = document.getElementById("auth-modal");
    if (btn && modal) {
      btn.addEventListener("click", () => modal.classList.remove("hidden"));
    }
    return;
  }

  const full = sessionUser;
  if (!full.shelves) {
    full.shelves = { reading: [], read: [], dropped: [] };
  }

  let bookList;
  try {
    bookList = await loadBooksForUi();
  } catch (err) {
    root.innerHTML =
      "<p>Не удалось загрузить каталог книг. Запустите сервер (<code>npm run dev</code>).</p>";
    console.error(err);
    return;
  }

  const booksById = bookList.reduce((acc, b) => {
    acc[b.id] = b;
    return acc;
  }, {});

  const shelfTitles = { reading: "Читаю", read: "Прочитано", dropped: "Брошено" };

  const renderShelfItems = (key) => {
    const ids = full.shelves[key];
    const items = ids.map((id) => booksById[id]).filter(Boolean);
    if (!items.length) {
      return `<p class="muted-text">Пока нет книг.</p>`;
    }
    return items
      .map(
        (b) => `
      <div class="shelf-item">
        <a href="./book.html?id=${b.id}" class="shelf-thumb"><img src="${b.cover}" alt="" referrerpolicy="no-referrer" onerror="this.onerror=null;this.src='${b.fallbackCover}'"></a>
        <div class="shelf-item-text">
          <a href="./book.html?id=${b.id}">${b.title}</a>
          <span class="book-author">${b.author}</span>
        </div>
        <button type="button" class="btn auth-btn" data-profile-remove data-shelf="${key}" data-book-id="${b.id}">Убрать</button>
      </div>`
      )
      .join("");
  };

  const bookOptions = bookList
    .map((b) => `<option value="${b.id}">${b.title} — ${b.author}</option>`)
    .join("");

  const avatarSrc = full.avatar || defaultProfileAvatarUrl(full.email);

  root.innerHTML = `
    <h1 class="page-title">Профиль</h1>
    <div class="profile-grid">
      <section class="card-block profile-settings">
        <h2>Аккаунт</h2>
        <div class="avatar-row">
          <img id="profile-avatar-preview" class="profile-avatar-preview" src="${avatarSrc}" alt="Аватар" width="120" height="120" />
          <div>
            <label class="file-label"><input type="file" id="profile-avatar-input" accept="image/*" /> Выбрать аватар</label>
            <p class="muted-text small">JPG или PNG, до ~400 КБ. Сохраняется в вашем профиле на сервере.</p>
          </div>
        </div>
        <label class="field-label">Никнейм</label>
        <input type="text" id="profile-nickname" value="" maxlength="40" />
        <p class="muted-text small">Email: <strong>${full.email}</strong></p>
        <button type="button" class="btn" id="profile-save">Сохранить профиль</button>
        <p id="profile-message" class="auth-message"></p>
      </section>
      <section class="card-block profile-add-book">
        <h2>Добавить книгу в список</h2>
        <div class="add-shelf-controls">
          <select id="profile-pick-book">${bookOptions}</select>
          <select id="profile-pick-shelf">
            <option value="reading">${shelfTitles.reading}</option>
            <option value="read">${shelfTitles.read}</option>
            <option value="dropped">${shelfTitles.dropped}</option>
          </select>
          <button type="button" class="btn" id="profile-add-shelf-btn">Добавить</button>
        </div>
      </section>
    </div>
    <div class="profile-shelves">
      ${["reading", "read", "dropped"]
        .map(
          (key) => `
        <section class="card-block profile-shelf-block">
          <h2>${shelfTitles[key]}</h2>
          <div class="shelf-list" data-shelf-list="${key}">${renderShelfItems(key)}</div>
        </section>`
        )
        .join("")}
    </div>
  `;

  const nickInput = document.getElementById("profile-nickname");
  if (nickInput) nickInput.value = full.nickname || "";

  const msg = document.getElementById("profile-message");
  const showProfileMsg = (text) => {
    if (msg) msg.textContent = text;
  };

  const persistProfile = async (patch) => {
    try {
      const res = await fetch(`${API_BASE}/api/me/profile`, {
        method: "PATCH",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(patch),
      });
      if (!res.ok) {
        showProfileMsg("Не удалось сохранить на сервере.");
        return;
      }
      await refreshSession();
      const next = getCurrentUser();
      if (!next) return;
      const headerMiniAvatar = document.getElementById("header-mini-avatar");
      const authStatus = document.getElementById("auth-status");
      if (authStatus) authStatus.textContent = `Привет, ${next.nickname || next.name}`;
      if (headerMiniAvatar) {
        if (next.avatar) {
          headerMiniAvatar.src = next.avatar;
          headerMiniAvatar.classList.remove("hidden");
        } else {
          headerMiniAvatar.removeAttribute("src");
          headerMiniAvatar.classList.add("hidden");
        }
      }
    } catch (err) {
      showProfileMsg("Ошибка сети.");
      console.error(err);
    }
  };

  const saveEl = document.getElementById("profile-save");
  if (saveEl) {
    saveEl.onclick = async () => {
      const nickEl = document.getElementById("profile-nickname");
      const nickname = String(nickEl?.value || "").trim() || full.name;
      await persistProfile({ nickname });
      showProfileMsg("Профиль сохранён.");
    };
  }

  const avatarInput = document.getElementById("profile-avatar-input");
  if (avatarInput) {
    avatarInput.onchange = (event) => {
      const file = event.target.files && event.target.files[0];
      if (!file || !file.type.startsWith("image/")) return;
      const reader = new FileReader();
      reader.onload = async () => {
        const dataUrl = String(reader.result || "");
        if (dataUrl.length > 500000) {
          showProfileMsg("Файл слишком большой. Выберите изображение поменьше.");
          return;
        }
        await persistProfile({ avatar: dataUrl });
        const preview = document.getElementById("profile-avatar-preview");
        if (preview) preview.src = dataUrl;
        showProfileMsg("Аватар обновлён.");
      };
      reader.readAsDataURL(file);
    };
  }

  const addShelfBtn = document.getElementById("profile-add-shelf-btn");
  if (addShelfBtn) {
    addShelfBtn.onclick = async () => {
      const bookId = document.getElementById("profile-pick-book")?.value;
      const shelf = document.getElementById("profile-pick-shelf")?.value;
      if (!bookId || !shelf) return;
      await setUserShelf(bookId, shelf);
      void renderProfilePage();
    };
  }
}

function isAdminSession() {
  return sessionStorage.getItem(STORAGE_ADMIN_SESSION_KEY) === "1";
}

function setAdminSession(active) {
  if (active) sessionStorage.setItem(STORAGE_ADMIN_SESSION_KEY, "1");
  else sessionStorage.removeItem(STORAGE_ADMIN_SESSION_KEY);
}

async function renderAdminPage() {
  const root = document.getElementById("admin-root");
  if (!root) return;

  const renderLogin = () => {
    root.innerHTML = `
      <div class="card-block admin-login-card">
        <h1>Админ-панель</h1>
        <p class="muted-text">Введите пароль администратора. Значение по умолчанию задано константой <code>ADMIN_PANEL_PASSWORD</code> в <code>script.js</code> (сейчас: <code>${ADMIN_PANEL_PASSWORD}</code>).</p>
        <form id="admin-login-form" class="admin-login-form">
          <input type="password" id="admin-password" placeholder="Пароль" required autocomplete="off" />
          <button type="submit" class="btn">Войти</button>
        </form>
        <p id="admin-login-msg" class="auth-message"></p>
      </div>
    `;
    document.getElementById("admin-login-form")?.addEventListener("submit", (event) => {
      event.preventDefault();
      const pwd = String(document.getElementById("admin-password")?.value || "");
      const el = document.getElementById("admin-login-msg");
      if (pwd === ADMIN_PANEL_PASSWORD) {
        setAdminSession(true);
        void renderAdminPage();
        el.textContent = "Неверный пароль.";
      }
    });
  };

  const renderPanel = async () => {
    let bookList;
    try {
      bookList = await loadBooksForUi();
    } catch (err) {
      root.innerHTML =
        "<p>Не удалось загрузить каталог. Запустите сервер (<code>npm run dev</code>).</p>";
      console.error(err);
      return;
    }

    const rows = bookList
      .map(
        (b) => `
      <tr>
        <td>${b.title}</td>
        <td>${b.author}</td>
        <td>${b.genre}</td>
        <td>${b.year}</td>
        <td><button type="button" class="btn auth-btn admin-delete" data-book-id="${b.id}">Удалить</button></td>
      </tr>`
      )
      .join("");

    root.innerHTML = `
      <div class="admin-toolbar">
        <h1 class="page-title">Управление каталогом</h1>
        <button type="button" class="btn auth-btn" id="admin-logout">Выйти из админки</button>
      </div>
      <p id="admin-panel-msg" class="auth-message"></p>
      <section class="card-block">
        <h2>Добавить книгу</h2>
        <form id="admin-add-form" class="admin-add-form">
          <input name="title" type="text" placeholder="Название" required />
          <input name="author" type="text" placeholder="Автор" required />
          <input name="genre" type="text" placeholder="Жанр" required />
          <input name="year" type="number" placeholder="Год" min="0" max="3000" required />
          <input name="pages" type="number" placeholder="Страниц" min="1" required />
          <input name="cover" type="url" placeholder="URL обложки (необязательно)" />
          <textarea name="description" rows="3" placeholder="Описание" required></textarea>
          <button type="submit" class="btn">Добавить в каталог</button>
        </form>
      </section>
      <section class="card-block admin-table-wrap">
        <h2>Все книги (${bookList.length})</h2>
        <div class="table-scroll">
          <table class="admin-table">
            <thead><tr><th>Название</th><th>Автор</th><th>Жанр</th><th>Год</th><th></th></tr></thead>
            <tbody>${rows}</tbody>
          </table>
        </div>
      </section>
    `;

    const panelMsg = document.getElementById("admin-panel-msg");
    const showPanelMsg = (t) => {
      if (panelMsg) panelMsg.textContent = t;
    };

      void renderAdminPage();

    document.getElementById("admin-add-form")?.addEventListener("submit", async (event) => {
      event.preventDefault();
      const fd = new FormData(event.target);
      const title = String(fd.get("title") || "").trim();
      const author = String(fd.get("author") || "").trim();
      const genre = String(fd.get("genre") || "").trim();
      const year = Number(fd.get("year"));
      const pages = Number(fd.get("pages"));
      const coverInput = String(fd.get("cover") || "").trim();
      const description = String(fd.get("description") || "").trim();
      const cover =
        coverInput ||
        `https://covers.openlibrary.org/b/title/${encodeURIComponent(title)}-L.jpg`;
      try {
        const res = await fetch(`${API_BASE}/api/books`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ title, author, genre, year, pages, cover, description }),
        });
        if (!res.ok) {
          showPanelMsg("Не удалось сохранить книгу на сервере.");
          return;
        }
        event.target.reset();
        showPanelMsg("Книга добавлена.");
        await renderAdminPage();
      } catch (err) {
        showPanelMsg("Ошибка сети при сохранении книги.");
        console.error(err);
      }
    });

    root.querySelectorAll(".admin-delete").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const id = btn.getAttribute("data-book-id");
        if (!id || !window.confirm("Удалить эту книгу из каталога?")) return;
        try {
          const res = await fetch(`${API_BASE}/api/books/${encodeURIComponent(id)}`, { method: "DELETE" });
          if (!res.ok) {
            showPanelMsg("Не удалось удалить книгу.");
            return;
          }
          await renderAdminPage();
        } catch (err) {
          showPanelMsg("Ошибка сети при удалении.");
          console.error(err);
        }
      });
    });
  };

  if (!isAdminSession()) {
    renderLogin();
    return;
  }
  await renderPanel();
}

const page = document.body.dataset.page;
void (async () => {
  await refreshSession();
  initAuth();
  if (page === "home") await renderHomePage();
  if (page === "catalog") await renderCatalogPage();
  if (page === "book") await renderBookPage();
  if (page === "reader") await renderReaderPage();
  if (page === "profile") await renderProfilePage();
  if (page === "admin") await renderAdminPage();
})();
