/**
 * رسومات المشاريع: SVG خفيفة تتلوّن تلقائياً مع الوضع الفاتح/الداكن.
 * كل رسم توضيحي وليس صورة مشروع حقيقية.
 */

const store = `
<svg class="project-art" viewBox="0 0 600 360" preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false">
  <rect class="pa-bg" width="600" height="360"/>
  <rect class="pa-surface pa-stroke" x="70" y="40" width="460" height="280" rx="14"/>
  <path class="pa-stroke" d="M70 82h460"/>
  <circle class="pa-line-strong" cx="92" cy="61" r="4"/>
  <circle class="pa-line" cx="106" cy="61" r="4"/>
  <circle class="pa-line" cx="120" cy="61" r="4"/>
  <rect class="pa-soft" x="236" y="52" width="130" height="18" rx="9"/>
  <rect class="pa-line" x="252" y="58" width="98" height="6" rx="3"/>
  <text class="pa-label-strong" x="96" y="116">متجر إلكتروني</text>
  <rect class="pa-soft" x="448" y="98" width="58" height="24" rx="12"/>
  <circle class="pa-accent" cx="462" cy="110" r="4"/>
  <rect class="pa-line" x="472" y="107" width="24" height="6" rx="3"/>

  <g>
    <rect class="pa-surface pa-stroke" x="94" y="138" width="124" height="142" rx="10"/>
    <rect class="pa-soft" x="104" y="148" width="104" height="72" rx="7"/>
    <circle class="pa-line" cx="132" cy="178" r="13"/>
    <path class="pa-line" d="M166 184l14-18 12 14 8-8 12 16v12h-46z"/>
    <rect class="pa-line-strong" x="104" y="230" width="72" height="8" rx="4"/>
    <rect class="pa-line" x="104" y="246" width="44" height="6" rx="3"/>
    <circle class="pa-accent" cx="200" cy="254" r="11"/>
    <path d="M195 254h10M200 249v10" stroke="#fff" stroke-width="1.8" stroke-linecap="round"/>
  </g>
  <g>
    <rect class="pa-surface pa-stroke" x="238" y="138" width="124" height="142" rx="10"/>
    <rect class="pa-soft" x="248" y="148" width="104" height="72" rx="7"/>
    <circle class="pa-line" cx="276" cy="178" r="13"/>
    <path class="pa-line" d="M310 184l14-18 12 14 8-8 12 16v12h-46z"/>
    <rect class="pa-line-strong" x="248" y="230" width="82" height="8" rx="4"/>
    <rect class="pa-line" x="248" y="246" width="38" height="6" rx="3"/>
    <circle class="pa-accent" cx="344" cy="254" r="11"/>
    <path d="M339 254h10M344 249v10" stroke="#fff" stroke-width="1.8" stroke-linecap="round"/>
  </g>
  <g>
    <rect class="pa-surface pa-stroke" x="382" y="138" width="124" height="142" rx="10"/>
    <rect class="pa-soft" x="392" y="148" width="104" height="72" rx="7"/>
    <circle class="pa-line" cx="420" cy="178" r="13"/>
    <path class="pa-line" d="M454 184l14-18 12 14 8-8 12 16v12h-46z"/>
    <rect class="pa-line-strong" x="392" y="230" width="64" height="8" rx="4"/>
    <rect class="pa-line" x="392" y="246" width="50" height="6" rx="3"/>
    <circle class="pa-accent" cx="488" cy="254" r="11"/>
    <path d="M483 254h10M488 249v10" stroke="#fff" stroke-width="1.8" stroke-linecap="round"/>
  </g>

  <rect class="pa-surface pa-stroke" x="110" y="298" width="380" height="32" rx="16"/>
  <circle class="pa-soft" cx="132" cy="314" r="9"/>
  <rect class="pa-line" x="150" y="311" width="170" height="6" rx="3"/>
  <rect class="pa-accent" x="424" y="306" width="50" height="16" rx="8"/>
</svg>`;

const app = `
<svg class="project-art" viewBox="0 0 600 360" preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false">
  <rect class="pa-bg" width="600" height="360"/>
  <rect class="pa-surface pa-stroke" x="214" y="24" width="172" height="312" rx="30"/>
  <rect class="pa-line-strong" x="274" y="38" width="52" height="8" rx="4"/>
  <circle class="pa-accent" cx="300" cy="62" r="11"/>
  <path d="M294 62h12M300 56v12" stroke="#fff" stroke-width="1.8" stroke-linecap="round"/>
  <rect class="pa-line-strong" x="240" y="84" width="64" height="9" rx="4"/>
  <rect class="pa-line" x="240" y="100" width="94" height="6" rx="3"/>

  <rect class="pa-soft" x="230" y="120" width="140" height="82" rx="12"/>
  <circle class="pa-line" cx="264" cy="150" r="14"/>
  <path class="pa-line" d="M300 156l18-22 14 17 9-8 15 22v22h-56z"/>
  <rect class="pa-surface pa-stroke" x="244" y="182" width="74" height="16" rx="8"/>
  <circle class="pa-accent" cx="254" cy="190" r="3"/>
  <rect class="pa-line" x="262" y="187" width="46" height="5" rx="2.5"/>

  <rect class="pa-line-strong" x="240" y="220" width="72" height="8" rx="4"/>
  <rect class="pa-line" x="240" y="236" width="112" height="6" rx="3"/>
  <rect class="pa-surface pa-stroke" x="230" y="254" width="140" height="34" rx="10"/>
  <rect class="pa-soft" x="240" y="262" width="34" height="18" rx="5"/>
  <rect class="pa-line-strong" x="282" y="265" width="42" height="6" rx="3"/>
  <rect class="pa-line" x="282" y="275" width="24" height="4" rx="2"/>
  <rect class="pa-accent" x="230" y="298" width="140" height="30" rx="15"/>
  <rect x="266" y="308" width="68" height="8" rx="4" fill="#fff"/>

  <rect class="pa-surface pa-stroke" x="62" y="96" width="126" height="90" rx="14"/>
  <rect class="pa-line-strong" x="76" y="112" width="54" height="7" rx="3"/>
  <rect class="pa-line" x="76" y="126" width="86" height="5" rx="2.5"/>
  <g>
    <rect class="pa-soft" x="76" y="144" width="20" height="26" rx="5"/>
    <rect class="pa-soft" x="102" y="144" width="20" height="26" rx="5"/>
    <rect class="pa-accent" x="128" y="144" width="20" height="26" rx="5"/>
    <rect class="pa-soft" x="154" y="144" width="20" height="26" rx="5"/>
  </g>
  <circle class="pa-accent-soft" cx="430" cy="150" r="24"/>
  <path class="pa-accent-stroke" d="M420 150h20M430 140v20" stroke-width="2.2" stroke-linecap="round"/>
  <rect class="pa-surface pa-stroke" x="398" y="210" width="110" height="56" rx="12"/>
  <circle class="pa-accent" cx="418" cy="232" r="4"/>
  <rect class="pa-line" x="430" y="228" width="54" height="6" rx="3"/>
  <rect class="pa-line" x="412" y="246" width="72" height="5" rx="2.5"/>
</svg>`;

const dashboard = `
<svg class="project-art" viewBox="0 0 600 360" preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false">
  <rect class="pa-bg" width="600" height="360"/>
  <rect class="pa-surface pa-stroke" x="46" y="32" width="508" height="296" rx="14"/>
  <path class="pa-stroke" d="M156 32v296"/>
  <circle class="pa-accent" cx="76" cy="62" r="9"/>
  <rect class="pa-line-strong" x="94" y="57" width="40" height="9" rx="4"/>
  <rect class="pa-soft" x="64" y="94" width="76" height="30" rx="8"/>
  <rect class="pa-line" x="76" y="104" width="52" height="6" rx="3"/>
  <rect class="pa-line" x="76" y="138" width="44" height="6" rx="3"/>
  <rect class="pa-line" x="76" y="158" width="56" height="6" rx="3"/>
  <rect class="pa-line" x="76" y="178" width="38" height="6" rx="3"/>
  <rect class="pa-line" x="76" y="198" width="50" height="6" rx="3"/>
  <rect class="pa-line" x="76" y="290" width="60" height="6" rx="3"/>

  <text class="pa-label-strong" x="184" y="66">نظرة عامة</text>
  <rect class="pa-soft" x="414" y="48" width="112" height="28" rx="14"/>
  <circle class="pa-accent" cx="430" cy="62" r="4"/>
  <rect class="pa-line" x="440" y="59" width="70" height="6" rx="3"/>

  <g>
    <rect class="pa-surface pa-stroke" x="184" y="90" width="106" height="64" rx="10"/>
    <rect class="pa-line" x="198" y="106" width="46" height="6" rx="3"/>
    <rect class="pa-line-strong" x="198" y="122" width="34" height="12" rx="4"/>
    <rect class="pa-accent" x="260" y="102" width="16" height="16" rx="5"/>
  </g>
  <g>
    <rect class="pa-surface pa-stroke" x="302" y="90" width="106" height="64" rx="10"/>
    <rect class="pa-line" x="316" y="106" width="52" height="6" rx="3"/>
    <rect class="pa-line-strong" x="316" y="122" width="28" height="12" rx="4"/>
    <rect class="pa-soft" x="378" y="102" width="16" height="16" rx="5"/>
  </g>
  <g>
    <rect class="pa-surface pa-stroke" x="420" y="90" width="106" height="64" rx="10"/>
    <rect class="pa-line" x="434" y="106" width="40" height="6" rx="3"/>
    <rect class="pa-line-strong" x="434" y="122" width="40" height="12" rx="4"/>
    <rect class="pa-soft" x="496" y="102" width="16" height="16" rx="5"/>
  </g>

  <rect class="pa-surface pa-stroke" x="184" y="172" width="342" height="132" rx="12"/>
  <rect class="pa-line" x="200" y="188" width="70" height="6" rx="3"/>
  <rect class="pa-soft" x="432" y="184" width="78" height="18" rx="9"/>
  <path class="pa-stroke" d="M204 276h300M204 244h300M204 212h300"/>
  <path class="pa-accent-stroke" d="M210 272l46-18 42 8 50-34 44 12 48-28 48 10" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>
  <circle class="pa-accent" cx="256" cy="254" r="3.5"/>
  <circle class="pa-accent" cx="348" cy="228" r="3.5"/>
  <circle class="pa-accent" cx="440" cy="240" r="3.5"/>
  <g>
    <rect class="pa-soft" x="210" y="286" width="8" height="18" rx="3"/>
    <rect class="pa-soft" x="232" y="280" width="8" height="24" rx="3"/>
    <rect class="pa-accent" x="254" y="274" width="8" height="30" rx="3"/>
    <rect class="pa-soft" x="276" y="282" width="8" height="22" rx="3"/>
    <rect class="pa-soft" x="298" y="276" width="8" height="28" rx="3"/>
    <rect class="pa-soft" x="320" y="284" width="8" height="20" rx="3"/>
    <rect class="pa-soft" x="342" y="278" width="8" height="26" rx="3"/>
  </g>
</svg>`;

const chatbot = `
<svg class="project-art" viewBox="0 0 600 360" preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false">
  <rect class="pa-bg" width="600" height="360"/>
  <rect class="pa-surface pa-stroke" x="104" y="36" width="392" height="288" rx="16"/>
  <path class="pa-stroke" d="M104 88h392"/>
  <circle class="pa-accent" cx="132" cy="62" r="13"/>
  <path d="M127 62h10M132 57v10" stroke="#fff" stroke-width="1.6" stroke-linecap="round"/>
  <text class="pa-label-strong" x="154" y="59">مساعد ROBOT IT</text>
  <circle class="pa-accent" cx="470" cy="58" r="3.5"/>
  <rect class="pa-line" x="154" y="68" width="58" height="5" rx="2.5"/>

  <rect class="pa-soft" x="128" y="108" width="210" height="54" rx="12"/>
  <rect class="pa-line" x="144" y="122" width="160" height="6" rx="3"/>
  <rect class="pa-line" x="144" y="138" width="116" height="6" rx="3"/>

  <rect class="pa-accent" x="330" y="176" width="142" height="40" rx="12"/>
  <rect x="346" y="189" width="108" height="5" rx="2.5" fill="#fff" opacity=".9"/>
  <rect x="346" y="200" width="72" height="5" rx="2.5" fill="#fff" opacity=".6"/>

  <rect class="pa-soft" x="128" y="230" width="238" height="38" rx="12"/>
  <rect class="pa-line" x="144" y="243" width="196" height="6" rx="3"/>
  <rect class="pa-line" x="144" y="254" width="132" height="5" rx="2.5"/>

  <rect class="pa-surface pa-stroke" x="128" y="282" width="196" height="28" rx="14"/>
  <rect class="pa-line" x="144" y="292" width="94" height="6" rx="3"/>
  <circle class="pa-accent" cx="464" cy="296" r="16"/>
  <path d="M469 296h-10M462 289l-6 7 6 7" stroke="#fff" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>

  <rect class="pa-surface pa-stroke" x="64" y="174" width="112" height="52" rx="12"/>
  <circle class="pa-accent" cx="84" cy="200" r="5"/>
  <rect class="pa-line" x="96" y="192" width="60" height="6" rx="3"/>
  <rect class="pa-line" x="78" y="210" width="72" height="5" rx="2.5"/>

  <rect class="pa-surface pa-stroke" x="430" y="108" width="112" height="48" rx="12"/>
  <rect class="pa-soft" x="444" y="122" width="32" height="22" rx="6"/>
  <rect class="pa-line" x="484" y="124" width="44" height="6" rx="3"/>
  <rect class="pa-line" x="484" y="136" width="28" height="5" rx="2.5"/>
</svg>`;

export const projectArt = { store, app, dashboard, chatbot };
