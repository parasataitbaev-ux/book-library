'use client';

import { useEffect, useState } from 'react';

export default function Home() {
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  if (!mounted) return null;

  return (
    <body data-page="home">
      <header className="topbar">
        <div className="container nav">
          <a className="logo" href="#home">BookLib</a>
          <nav className="menu">
            <a href="#home" className="active">Главная</a>
            <a href="#catalog">Каталог</a>
            <a href="#profile">Профиль</a>
            <a href="#admin">Админ</a>
          </nav>
          <div className="auth-box">
            <img id="header-mini-avatar" className="header-mini-avatar hidden" alt="" width="32" height="32" />
            <span id="auth-status" className="auth-status">Гость</span>
            <button id="open-auth-btn" className="btn auth-btn">Вход / Регистрация</button>
            <button id="logout-btn" className="btn auth-btn hidden">Выйти</button>
          </div>
        </div>
      </header>

      <main className="container">
        <section className="hero">
          <h1>Читай лучшие книги онлайн</h1>
          <p>Фантастика, детективы, классика, психология и многое другое в одном месте.</p>
          <a className="btn" href="#catalog">Перейти в каталог</a>
          <form id="home-search-form" className="home-search">
            <input id="home-search-input" type="text" placeholder="Быстрый поиск книги или автора..." />
            <button type="submit" className="btn">Найти</button>
          </form>
        </section>

        <section>
          <div className="section-title-row">
            <h2>Популярные книги</h2>
          </div>
          <div id="popular-grid" className="book-grid"></div>
        </section>

        <section>
          <div className="section-title-row">
            <h2>Новые поступления</h2>
          </div>
          <div id="new-grid" className="book-grid"></div>
        </section>

        <section>
          <div className="section-title-row">
            <h2>Популярные писатели</h2>
          </div>
          <div id="writers-list" className="writers-list"></div>
        </section>
      </main>

      <div id="auth-modal" className="modal hidden">
        <div className="modal-content">
          <h3>Вход и регистрация</h3>
          <div className="auth-forms">
            <form id="register-form">
              <h4>Регистрация</h4>
              <input name="name" type="text" placeholder="Ваше имя" required />
              <input name="email" type="email" placeholder="Email" required />
              <input name="password" type="password" placeholder="Пароль" minLength={6} required />
              <button type="submit" className="btn">Зарегистрироваться</button>
            </form>
            <form id="login-form">
              <h4>Вход</h4>
              <input name="email" type="email" placeholder="Email" required />
              <input name="password" type="password" placeholder="Пароль" required />
              <button type="submit" className="btn">Войти</button>
            </form>
          </div>
          <p id="auth-message" className="auth-message"></p>
          <button id="close-auth-btn" className="close-modal">Закрыть</button>
        </div>
      </div>

      <script src="/script.js"></script>
    </body>
  );
}