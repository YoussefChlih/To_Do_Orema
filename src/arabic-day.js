import { scoreDay } from "./score-day.js";

const facts = [
  [
    "400 مليون+",
    "تُستعمل العربية يوميًا على لسان أكثر من 400 مليون شخص، وفق اليونسكو.",
  ],
  [
    "18 ديسمبر 1973",
    "اعتمدت الجمعية العامة للأمم المتحدة العربية لغة رسمية سادسة للمنظمة، ومن هذا التاريخ جاءت مناسبة الاحتفاء.",
  ],
  [
    "من الشعر إلى الرواية",
    "حفظت القصائد والأمثال والحكايات تجارب مجتمعات عربية متنوّعة، ووسّعت الصحافة والرواية الحديثة مجالات التعبير.",
  ],
  [
    "لغة القرآن",
    "نزل القرآن بالعربية، ويتلو المسلمون نصّه العربي في الصلاة حول العالم.",
  ],
  [
    "جسر للمعرفة",
    "حملت المؤلفات والترجمات العربية أعمالًا في الطب والفلك والرياضيات، وأسهمت في تداول المعارف بين الحضارات.",
  ],
  [
    "الخط العربي · 2021",
    "أدرجت اليونسكو معارف الخط العربي ومهاراته وممارساته في القائمة التمثيلية للتراث الثقافي غير المادي.",
  ],
  [
    "الفصحى واللهجات",
    "تجمع الفصحى قرّاء من بلدان مختلفة، فيما تحمل اللهجات المحلية ذاكرة المدن والقرى وتنوّعها.",
  ],
];

export function showArabicDay(host) {
  if (!host) return;
  const day = scoreDay(new Date(), 0);
  const active = day.endsWith("-12-18");
  if (host.dataset.active === String(active)) return;
  host.dataset.active = String(active);
  host.innerHTML = active
    ? `
    <details class="arabicDay card">
      <summary><span class="arabicDayLetter" aria-hidden="true">ض</span>
        <span><small>18 ديسمبر</small><strong>اليوم العالمي للغة العربية</strong>
          <span>رحلة في تاريخ العربية وإبداعها</span></span></summary>
      <div class="arabicDayBody">
        <p>نحتفي بالعربية وبقدرتها على حمل المعرفة والخيال عبر الأجيال. تعرّف على محطات من تاريخها، من الشعر الشفهي إلى المخطوطات وفن الخط.</p>
        <dl>${facts.map(([title, text]) => `<div><dt>${title}</dt><dd>${text}</dd></div>`).join("")}</dl>
        <p class="arabicDayClassic">هل جرّبت أن تشرح فكرة علمية صعبة في جملة عربية واضحة؟</p>
        <p class="arabicDayFlower">هل جرّبتِ كتابة مفردة تحبّينها بخطكِ وإهداءها لمن تحبّين؟</p>
        <p class="arabicDaySources"><a href="https://www.unesco.org/ar/world-arabic-language-day" target="_blank" rel="noopener noreferrer">اليونسكو · اليوم العالمي</a>
          <a href="https://ich.unesco.org/en/RL/arabic-calligraphy-knowledge-skills-and-practices-01718" target="_blank" rel="noopener noreferrer">اليونسكو · الخط العربي</a></p>
      </div>
    </details>`
    : "";
}
