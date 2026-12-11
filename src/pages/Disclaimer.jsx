import { Link } from "react-router-dom";
import { WarningIcon } from "../components/Icons";

const Disclaimer = () => {
  return (
    <div className="static-page">
      <div className="static-container">
        <h1>免责声明</h1>

        <div className="disclaimer-content">
          <section className="disclaimer-section">
            <h2>内容声明</h2>
            <p>
              <strong>
                MStream 的服务器上不托管任何视频文件。
              </strong>{" "}
              本平台索引或展示的全部内容均来自无关联的第三方。本应用仅作为发现与播放界面，用于访问互联网上公开可得的内容。
            </p>
          </section>

          <section className="disclaimer-section">
            <h2>知识产权与责任</h2>
            <p>
              对于托管在外部第三方服务器上的内容，我们不承担任何责任，亦不对此类内容负有任何法律责任。所有商标、媒体素材、海报、片名与版权均归其各自的制作公司、影业与权利人所有。
            </p>
          </section>

          <section className="disclaimer-section">
            <h2>教育与演示用途</h2>
            <p>
              本站用于现代单页 Web 应用的教育演示。MStream 是一个实验性项目，并非商业订阅服务。
            </p>
            <p>
              <strong>
                我们强烈鼓励用户通过官方授权平台观看内容，以支持创作社群与娱乐产业。
              </strong>
            </p>
          </section>

          <section className="disclaimer-section">
            <h2>用户责任</h2>
            <p>MStream 用户须自行负责：</p>
            <ul className="responsibility-list">
              <li>
                遵守当地关于流媒体内容的法律法规
              </li>
              <li>
                确保在其所在地区拥有合法访问内容的权利
              </li>
              <li>
                通过官方渠道支持独立艺术家与内容创作者
              </li>
            </ul>
          </section>

          <section className="disclaimer-section">
            <h2>技术信息</h2>
            <p>
              MStream 使用 The Movie Database（TMDB）API 获取电影与电视剧信息，包括片名、简介、评分、演职员表、海报与上映日期。相关数据的使用遵循 TMDB API 规范条款。
            </p>
          </section>

          <section className="disclaimer-section warning-section">
            <div className="warning-banner">
              <h3>
                <WarningIcon size={20} />
                重要提示
              </h3>
              <p>
                MStream 开发者不对因使用本应用而可能产生的任何问题负责。用户必须确保遵守其所在地区的所有适用法律。
              </p>
            </div>
          </section>

          <section className="disclaimer-section support-section">
            <h2>支持官方平台</h2>
            <p
              style={{
                textAlign: "center",
                marginBottom: "1.5rem",
                color: "var(--text-secondary)",
              }}
            >
              订阅官方流媒体服务，支持电影人与创作者：
            </p>
            <div className="platform-list">
              <a
                href="https://netflix.com"
                target="_blank"
                rel="noopener noreferrer"
                className="platform-link"
              >
                Netflix
              </a>
              <a
                href="https://hulu.com"
                target="_blank"
                rel="noopener noreferrer"
                className="platform-link"
              >
                Hulu
              </a>
              <a
                href="https://disneyplus.com"
                target="_blank"
                rel="noopener noreferrer"
                className="platform-link"
              >
                Disney+
              </a>
              <a
                href="https://max.com"
                target="_blank"
                rel="noopener noreferrer"
                className="platform-link"
              >
                Max
              </a>
              <a
                href="https://amazon.com/primevideo"
                target="_blank"
                rel="noopener noreferrer"
                className="platform-link"
              >
                Prime Video
              </a>
            </div>
          </section>
        </div>

        <div className="static-links">
          <Link to="/about" className="static-link"> 关于我们 </Link>
          <Link to="/" className="static-link"> 返回首页 </Link>
        </div>
      </div>
    </div>
  );
};

export default Disclaimer;
