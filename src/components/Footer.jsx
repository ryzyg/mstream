import { Fragment } from "react";
import { Link } from "react-router-dom";
import { ExternalLinkIcon, SparkleIcon } from "./Icons";

const NAV_LINKS = [
  { to: "/", label: "首页" },
  { to: "/movies", label: "电影" },
  { to: "/tv-shows", label: "电视剧" },
  { to: "/popular", label: "热门" },
  { to: "/library", label: "我的收藏" },
];

const PLATFORM_LINKS = [
  { to: "/about", label: "关于 MStream" },
  { to: "/disclaimer", label: "免责声明" },
  {
    href: "https://github.com/cd-Crypton/mstream",
    label: "GitHub 源码",
    title: "MStream 在 GitHub 上的开源仓库",
    external: true,
  },
];

const PARTNERS = [
  {
    id: "aidrama",
    href: "https://aidrama.mstream.site/",
    title: "AI Drama",
    subtitle: "无限畅看 AI 短剧与短视频",
    description:
      "想无限畅看 AI 短剧与短视频吗？",
    cta: "观看 AI 短剧",
    linkTitle: "在线观看 AI 短剧与短视频",
    ctaTitle: "在线播放 AI 短剧与短视频",
  },
  {
    id: "panelrift",
    href: "https://panelrift.eu.cc/",
    title: "PanelRift",
    subtitle: "免费韩漫与漫画阅读器",
    description:
      "免费阅读数千话韩漫，每日更新。",
    cta: "在线看漫画",
    linkTitle: "在 PanelRift 免费阅读韩漫、漫画与网络漫画",
    ctaTitle: "在 PanelRift 在线免费阅读韩漫与漫画",
  },
];

const BOTTOM_LINKS = [
  { to: "/about", label: "关于" },
  { to: "/disclaimer", label: "免责声明" },
  {
    href: "https://aidrama.mstream.site/",
    label: "AI Drama",
    title: "AI Drama - 无限畅看 AI 短剧与短视频",
  },
  {
    href: "https://panelrift.eu.cc/",
    label: "PanelRift 漫画",
    title: "PanelRift - 免费阅读韩漫与网络漫画",
  },
];

const Footer = () => {
  const currentYear = new Date().getFullYear();

  return (
    <footer className="footer" role="contentinfo">
      <div className="footer-container">
        <div className="footer-grid">
          {/* Brand Column */}
          <div className="footer-col footer-col-brand">
            <Link to="/" className="footer-brand-title" aria-label="MStream 首页">
              <span className="brand-accent">M</span>STREAM
            </Link>

            <p className="footer-brand-desc">
              你的免费影视门户，以超清画质观看热门电影、电视剧与精品动漫。
            </p>

            <div className="footer-status-pill">
              <span className="status-dot" aria-hidden="true" />
              <span>极速影院架构</span>
            </div>
          </div>

          {/* Navigation Column */}
          <nav className="footer-col" aria-label="页脚导航">
            <h4 className="footer-heading">导航</h4>
            <ul className="footer-nav-list">
              {NAV_LINKS.map((l) => (
                <li key={l.to}>
                  <Link to={l.to}>{l.label}</Link>
                </li>
              ))}
            </ul>
          </nav>

          {/* Platform / Legal Column */}
          <nav className="footer-col" aria-label="平台链接">
            <h4 className="footer-heading">平台</h4>
            <ul className="footer-nav-list">
              {PLATFORM_LINKS.map((l) => (
                <li key={l.label}>
                  {l.external ? (
                    <a
                      href={l.href}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="footer-external-link"
                      title={l.title}
                    >
                      {l.label} <ExternalLinkIcon size={12} aria-hidden="true" />
                      <span className="sr-only"> （在新标签页打开）</span>
                    </a>
                  ) : (
                    <Link to={l.to}>{l.label}</Link>
                  )}
                </li>
              ))}
            </ul>
          </nav>

          {/* Explore Our Platforms */}
          <div className="footer-col footer-col-partner">
            <h4 className="footer-heading">
              <span className="partner-badge-glow">
                <SparkleIcon size={13} aria-hidden="true" />
                探索我们的平台
              </span>
            </h4>

            {PARTNERS.map((p) => (
              <article key={p.id} className="footer-partner-card">
                <div className="partner-card-header">

                  <div>
                    <a
                      href={p.href}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="footer-partner-title"
                      title={p.linkTitle}
                    >
                      {p.title}
                      <ExternalLinkIcon size={13} aria-hidden="true" />
                      <span className="sr-only"> （在新标签页打开）</span>
                    </a>

                    <span className="partner-subtitle">{p.subtitle}</span>
                  </div>
                </div>

                <p className="footer-partner-desc">{p.description}</p>

                <a
                  href={p.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="footer-partner-cta"
                  title={p.ctaTitle}
                >
                  <span>{p.cta}</span>
                  <span className="partner-arrow" aria-hidden="true">
                    &rarr;
                  </span>
                  <span className="sr-only"> （在新标签页打开）</span>
                </a>
              </article>
            ))}
          </div>
        </div>

        {/* Footer Bottom Strip */}
        <div className="footer-bottom">
          <p className="footer-copy">
            &copy; {currentYear} MSTREAM. 为影迷与娱乐爱好者精心打造。
          </p>

          <div className="footer-bottom-links">
            {BOTTOM_LINKS.map((l, i) => (
              <Fragment key={l.label}>
                {i > 0 && (
                  <span className="footer-dot" aria-hidden="true">
                    •
                  </span>
                )}
                {l.href ? (
                  <a
                    href={l.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="footer-backlink-highlight"
                    title={l.title}
                  >
                    {l.label}
                    <span className="sr-only"> （在新标签页打开）</span>
                  </a>
                ) : (
                  <Link to={l.to}>{l.label}</Link>
                )}
              </Fragment>
            ))}
          </div>
        </div>
      </div>
    </footer>
  );
};

export default Footer;