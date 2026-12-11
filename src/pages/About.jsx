import { Link } from "react-router-dom";
import {
  FlameIcon,
  SearchIcon,
  TvIcon,
  SparkleIcon,
  GitHubIcon,
  BookOpenIcon,
  ExternalLinkIcon,
} from "../components/Icons";

const About = () => {
  return (
    <div className="static-page">
      <div className="static-container">
        <h1>关于 MStream</h1>

        <div className="about-content">
          <section className="about-section">
            <h2>欢迎来到 MStream</h2>
            <p>
              欢迎来到 MStream，这里是你探索电影、电视剧与动漫世界的理想之地。我们的目标是提供优雅、极速、易用的界面，让你发现新内容、追踪热门影视，享受沉浸式的观影体验。
            </p>
          </section>

          <section className="about-section">
            <h2>我们的技术</h2>
            <p>
              本平台采用 React、Vite 与 Cloudflare Pages 等现代 Web 架构构建，提供高速、动态且响应迅速的影视发现体验。我们通过 The Movie Database（TMDB）API 获取实时元数据，确保影视信息及时准确。
            </p>
          </section>

          <section className="about-section">
            <h2>核心亮点</h2>
            <div className="features-grid">
              <div className="feature-card">
                <div className="feature-icon">
                  <FlameIcon size={26} fill="currentColor" />
                </div>
                <h3>热门片库</h3>
                <p>
                  实时更新，发现最受欢迎的电影与电视剧
                </p>
              </div>

              <div className="feature-card">
                <div className="feature-icon">
                  <SearchIcon size={24} />
                </div>
                <h3>即时搜索</h3>
                <p>
                  在丰富的片库中查找你喜欢的电影与演员
                </p>
              </div>

              <div className="feature-card">
                <div className="feature-icon">
                  <TvIcon size={24} />
                </div>
                <h3>多屏自适应</h3>
                <p>
                  针对桌面、平板与手机屏幕完美优化
                </p>
              </div>

              <div className="feature-card">
                <div className="feature-icon">
                  <SparkleIcon size={24} />
                </div>
                <h3>OLED 影院设计</h3>
                <p>
                  精心打造的深色美学，氛围光效与高对比度
                </p>
              </div>
            </div>
          </section>

          {/* Featured Entertainment Partner / SEO Backlink: PanelRift */}
          <section className="about-section about-partner-section">
            <div className="partner-header-tag">
              <SparkleIcon size={16} />
              <span>推荐阅读伙伴</span>
            </div>
            <h2>在 PanelRift 发现原创网络漫画与漫画</h2>
            <p>
              动漫与亚洲影视改编作品往往源自经典的网络漫画、韩漫与日漫故事。如果你喜欢 MStream 上播放的故事，不妨到我们的精选阅读伙伴平台探索原作连载：{" "}
              <a
                href="https://panelrift.eu.cc/"
                target="_blank"
                rel="noopener"
                className="about-inline-partner-link"
                title="在 PanelRift 在线免费阅读韩漫与漫画"
              >
                <strong>PanelRift（免费韩漫与网络漫画阅读器）</strong>
              </a>
              .
            </p>

            <div className="partner-spotlight-card">
              <div className="partner-spotlight-header">
                <div className="partner-spotlight-icon">
                  <BookOpenIcon size={28} />
                </div>
                <div>
                  <span className="partner-badge-pill">姊妹平台</span>
                  <h3 className="partner-spotlight-title">
                    PanelRift &mdash; 免费阅读韩漫与漫画
                  </h3>
                </div>
              </div>

              <p className="partner-spotlight-desc">
                PanelRift 专为网络漫画爱好者打造，拥有丰富的韩国韩漫、日本漫画与中国国漫资源，涵盖奇幻、动作、转生异世界、浪漫与武侠等类型。
              </p>

              <div className="partner-perks-grid">
                <div className="partner-perk-item">
                  <span className="perk-bullet">⚡</span>
                  <div>
                    <strong>每日更新</strong>
                    <p>
                      热门韩漫章节一经翻译扫描完成，即可第一时间阅读。
                    </p>
                  </div>
                </div>
                <div className="partner-perk-item">
                  <span className="perk-bullet">📱</span>
                  <div>
                    <strong>移动端优化阅读器</strong>
                    <p>
                      为 iPhone、Android 与平板设计的流畅竖向连续滚动阅读。
                    </p>
                  </div>
                </div>
                <div className="partner-perk-item">
                  <span className="perk-bullet">🎨</span>
                  <div>
                    <strong>高清画质</strong>
                    <p>
                      未经压缩的精美彩色图片，让插画栩栩如生。
                    </p>
                  </div>
                </div>
              </div>

              <div className="partner-action-box">
                <a
                  href="https://panelrift.eu.cc/"
                  target="_blank"
                  rel="noopener"
                  className="partner-cta-button"
                  title="在 PanelRift 免费阅读韩漫、漫画与网络漫画"
                >
                  <span>开始在 PanelRift 阅读</span>
                  <ExternalLinkIcon size={18} />
                </a>
                <span className="partner-cta-note">
                  100% 免费 • 无需强制注册
                </span>
              </div>
            </div>
          </section>

          <section className="about-section">
            <h2>我们的承诺</h2>
            <p>
              我们致力于提供出色的影视发现界面，同时尊重内容创作者。我们鼓励所有用户通过官方影业与授权发行服务观看和订阅，以支持娱乐产业。
            </p>
          </section>

          <section className="about-section contact-section">
            <h2>联系我们</h2>
            <p>
              有建议、反馈或想法？我们很乐意与你合作！
            </p>
            <div className="contact-info">
              <p
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "8px",
                }}
              >
                <GitHubIcon size={20} />
                <span>GitHub: </span>
                <a
                  href="https://github.com/cd-Crypton/mstream"
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  github.com/cd-Crypton/mstream
                </a>
              </p>
            </div>
          </section>
        </div>

        <div className="static-links">
          <Link to="/disclaimer" className="static-link">
            查看免责声明
          </Link>
          <Link to="/" className="static-link">
            返回首页
          </Link>
        </div>
      </div>
    </div>
  );
};

export default About;
