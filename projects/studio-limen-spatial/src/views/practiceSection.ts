import {
  COMMISSION_OPTIONS,
  PRACTICE_IDENTITY,
  PRACTICE_METRICS,
  PRACTICE_PRINCIPLES,
  RECOGNITIONS,
  STUDIO_OFFICES,
} from '../content/practiceData';
import { escapeHtml } from '../utils/dom';

export class PracticeSectionView {
  private root: HTMLElement;
  private onBackToTop: () => void;

  constructor(root: HTMLElement, onBackToTop: () => void) {
    this.root = root;
    this.onBackToTop = onBackToTop;
    this.render();
  }

  private render(): void {
    const metricsHtml = PRACTICE_METRICS.map(
      (m) => `
      <div class="practice-metric-item">
        <span class="metric-value mono-num">${escapeHtml(m.value)}</span>
        <span class="metric-zh">${escapeHtml(m.labelZh)}</span>
        <span class="metric-en">${escapeHtml(m.labelEn)}</span>
      </div>
    `
    ).join('');

    const principlesHtml = PRACTICE_PRINCIPLES.map(
      (p) => `
      <article class="principle-card">
        <div class="principle-head">
          <span class="mono-tag">${escapeHtml(p.number)}</span>
          <h3>${escapeHtml(p.titleZh)}</h3>
          <span class="principle-en">${escapeHtml(p.titleEn)}</span>
        </div>
        <p>${escapeHtml(p.description)}</p>
      </article>
    `
    ).join('');

    const recognitionsHtml = RECOGNITIONS.map(
      (r) => `
      <div class="recognition-row">
        <span class="rec-year mono-num">${escapeHtml(r.year)}</span>
        <div class="rec-title">
          <strong>${escapeHtml(r.honorZh)}</strong>
          <span>${escapeHtml(r.honorEn)}</span>
        </div>
        <span class="rec-work">${escapeHtml(r.work)}</span>
        <span class="rec-inst">${escapeHtml(r.institution)}</span>
      </div>
    `
    ).join('');

    const officesHtml = STUDIO_OFFICES.map(
      (o) => `
      <div class="studio-office-block">
        <div class="office-head">
          <h3>${escapeHtml(o.cityZh)}</h3>
          <span class="mono-tag">${escapeHtml(o.cityEn)} · ${escapeHtml(o.coordinates)}</span>
        </div>
        <p class="office-role">${escapeHtml(o.roleZh)}</p>
        <p class="office-address">${escapeHtml(o.address)}<br />${escapeHtml(o.postal)}</p>
        <div class="office-links mono-num">
          <span>${escapeHtml(o.phone)}</span>
          <a href="mailto:${escapeHtml(o.email)}">${escapeHtml(o.email)}</a>
        </div>
      </div>
    `
    ).join('');

    const typeOptionsHtml = COMMISSION_OPTIONS.typologies
      .map((t) => `<option value="${escapeHtml(t)}">${escapeHtml(t)}</option>`)
      .join('');

    const scaleOptionsHtml = COMMISSION_OPTIONS.scales
      .map((s) => `<option value="${escapeHtml(s)}">${escapeHtml(s)}</option>`)
      .join('');

    this.root.innerHTML = `
      <section class="practice-band" id="section-practice" aria-labelledby="practice-heading">
        <div class="section-grid-header">
          <div class="section-header-left">
            <span class="mono-tag">02 · PRACTICE &amp; METHODOLOGY</span>
            <h2 id="practice-heading">事务所实践与构造哲学</h2>
          </div>
          <p class="section-header-desc">
            2016 年创立于上海与苏黎世。${escapeHtml(PRACTICE_IDENTITY.brandZh)}长期聚焦文化建筑、城市遗产更新、山地与滨海公共空间，以全流程构造深化确保图纸精准落地为实体建筑。
          </p>
        </div>

        <div class="practice-metrics-strip">
          ${metricsHtml}
        </div>

        <div class="principles-grid">
          ${principlesHtml}
        </div>

        <div class="recognitions-ledger" aria-label="荣誉、双年展与出版记录">
          <div class="ledger-header">
            <span class="mono-tag">AWARDS, BIENNALES &amp; MONOGRAPHS · 荣誉与出版年鉴</span>
          </div>
          <div class="recognition-list">
            ${recognitionsHtml}
          </div>
        </div>
      </section>

      <section class="commission-band" id="section-commission" aria-labelledby="commission-heading">
        <div class="section-grid-header">
          <div class="section-header-left">
            <span class="mono-tag">03 · COMMISSION &amp; STUDIOS</span>
            <h2 id="commission-heading">项目委托与双城办公室</h2>
          </div>
          <p class="section-header-desc">
            我们每年仅承接 4 至 6 项深度委托，确保主持建筑师直接介入基地踏勘、方案推敲至现场驻场监造全周期。
          </p>
        </div>

        <div class="commission-grid">
          <div class="studios-column">
            ${officesHtml}
          </div>

          <div class="commission-form-column">
            <div class="commission-form-panel" id="commission-form-panel">
              <div class="form-panel-header">
                <span class="mono-tag">NEW INQUIRY · 委托咨询</span>
                <p>请填写场地基本条件与预计规模，由上海或苏黎世主持合伙人团队审阅回复。</p>
              </div>

              <form class="commission-form" id="commission-form" novalidate>
                <div class="form-row-two">
                  <label class="field-group">
                    <span class="field-label">建筑类型 Typology</span>
                    <select name="typology" required>
                      ${typeOptionsHtml}
                    </select>
                  </label>

                  <label class="field-group">
                    <span class="field-label">预计建筑面积 Estimated GFA</span>
                    <select name="scale" required>
                      ${scaleOptionsHtml}
                    </select>
                  </label>
                </div>

                <div class="form-row-two">
                  <label class="field-group">
                    <span class="field-label">所在城市 / 基地位置 City &amp; Site</span>
                    <input type="text" name="city" placeholder="例如：杭州 / 苏黎世 / 平潭" required />
                  </label>

                  <label class="field-group">
                    <span class="field-label">委托方名称 Client / Organization</span>
                    <input type="text" name="client" placeholder="机构名称或个人姓名" required />
                  </label>
                </div>

                <label class="field-group">
                  <span class="field-label">联系邮箱 Direct Email</span>
                  <input type="email" name="email" placeholder="name@organization.com" required />
                </label>

                <label class="field-group">
                  <span class="field-label">场地条件与周期简述 Site Brief &amp; Schedule</span>
                  <textarea
                    name="brief"
                    rows="4"
                    placeholder="简述用地属性、周边环境特点、预期设计启动与建成年份……"
                    required
                  ></textarea>
                </label>

                <p class="form-error-msg" id="commission-error" role="alert" hidden></p>

                <div class="form-actions">
                  <span class="form-assurance">所有委托资料严格遵循事务所保密协议处理。</span>
                  <button type="submit" class="submit-commission-btn">提交项目委托意向 →</button>
                </div>
              </form>
            </div>
          </div>
        </div>
      </section>

      <footer class="site-footer">
        <div class="footer-inner">
          <div class="footer-left">
            <span class="footer-brand">${escapeHtml(PRACTICE_IDENTITY.brandEn)}</span>
            <span>${escapeHtml(PRACTICE_IDENTITY.brandZh)}</span>
            <span class="mono-num">SHANGHAI · ZÜRICH · © 2016–2026</span>
            <a href="https://kjwlabs.com" target="_blank" rel="noopener" class="footer-credit-link">designed by KJWLabs</a>
          </div>
          <button type="button" class="text-action-btn footer-top-btn">↑ 返回序列开端</button>
        </div>
      </footer>
    `;

    this.root.querySelector('.footer-top-btn')?.addEventListener('click', () => this.onBackToTop());
    this.bindForm();
  }

  private bindForm(): void {
    const panel = this.root.querySelector('#commission-form-panel') as HTMLElement | null;
    const form = this.root.querySelector('#commission-form') as HTMLFormElement | null;
    const errorEl = this.root.querySelector('#commission-error') as HTMLElement | null;
    if (!panel || !form || !errorEl) return;

    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const data = new FormData(form);
      const typology = String(data.get('typology') ?? '').trim();
      const scale = String(data.get('scale') ?? '').trim();
      const city = String(data.get('city') ?? '').trim();
      const client = String(data.get('client') ?? '').trim();
      const email = String(data.get('email') ?? '').trim();
      const brief = String(data.get('brief') ?? '').trim();

      if (!city || !client || !email || !brief) {
        errorEl.textContent = '请完整填写城市位置、委托方名称、联系邮箱及场地简述。';
        errorEl.hidden = false;
        return;
      }

      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        errorEl.textContent = '请输入有效的电子邮箱地址，以便主持建筑师团队与您取得联络。';
        errorEl.hidden = false;
        return;
      }

      errorEl.hidden = true;
      const refNum = `SL-2026-${String(Math.floor(1000 + Math.random() * 9000))}`;

      panel.innerHTML = `
        <div class="commission-receipt" role="status">
          <div class="receipt-top">
            <span class="mono-tag">INQUIRY LOGGED · 委托受理回执</span>
            <span class="receipt-ref mono-num">${refNum}</span>
          </div>
          <h3>感谢您的建筑委托咨询，${escapeHtml(client)}。</h3>
          <p class="receipt-lead">
            项目初步简报已登记。上海与苏黎世主持合伙人团队将在 <strong>48 小时内</strong>审阅场地可行性，并通过 <strong>${escapeHtml(email)}</strong> 与您安排初谈。
          </p>
          <dl class="receipt-summary">
            <div><dt>建筑类型</dt><dd>${escapeHtml(typology)}</dd></div>
            <div><dt>预计规模</dt><dd>${escapeHtml(scale)}</dd></div>
            <div><dt>基地城市</dt><dd>${escapeHtml(city)}</dd></div>
          </dl>
          <button type="button" class="text-action-btn" id="reset-commission-btn">← 新建另一项委托咨询</button>
        </div>
      `;

      panel.querySelector('#reset-commission-btn')?.addEventListener('click', () => {
        this.render();
      });
    });
  }
}
