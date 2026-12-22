"use strict";

// Interactive Study Lab — zero dependencies, built with safe DOM nodes (no untrusted innerHTML).
(function () {
  const NIP = [
    { age: "Birth", vaccines: "BCG", route: "Intradermal (0.05 mL <1 mo; 0.1 mL ≥1 mo), upper RIGHT arm", note: "Nepal-specific site: RIGHT arm! Protects against severe childhood TB (miliary/meningeal)." },
    { age: "6 wk", vaccines: "Penta-1 · OPV-1 · PCV-1 · Rota-1", route: "Penta: IM LEFT thigh · PCV: IM mid RIGHT thigh · OPV/Rota: Oral", note: "Penta = DPT + HepB + Hib (freeze-sensitive!)." },
    { age: "10 wk", vaccines: "Penta-2 · OPV-2 · PCV-2 · Rota-2", route: "Penta: IM LEFT thigh · PCV: IM mid RIGHT thigh · OPV/Rota: Oral", note: "Rotavirus series completes with 2 doses in Nepal." },
    { age: "14 wk", vaccines: "Penta-3 · OPV-3 · fIPV-1", route: "fIPV-1: Intradermal (0.1 mL), upper RIGHT arm", note: "Primary Penta & OPV series completed." },
    { age: "9 mo", vaccines: "MR-1 · PCV-3 · fIPV-2", route: "MR-1: SC upper LEFT arm · PCV-3: IM mid RIGHT thigh · fIPV-2: ID upper RIGHT arm", note: "High-yield trap: fIPV-2 booster is at 9 mo (older guides said 6 & 14 wk!)." },
    { age: "12 mo", vaccines: "JE (Japanese Encephalitis)", route: "Subcutaneous (0.5 mL), upper RIGHT thigh", note: "Routine 1-dose vaccine in Nepal." },
    { age: "15 mo", vaccines: "MR-2 · TCV", route: "MR-2: SC upper LEFT arm · TCV: IM mid LEFT thigh", note: "High-yield trap: TCV is given with MR-2 at 15 mo!" },
    { age: "HPV", vaccines: "HPV Vaccine (bivalent 16/18)", route: "Single dose 0.5 mL IM, upper LEFT arm (deltoid)", note: "FWD 2081 guideline: routine for Grade 6 / out-of-school age 10 (initial Magh 2081 campaign covered Grades 6–10 / ages 10–14)." },
    { age: "Pregnant", vaccines: "Td-1 · Td-2 (+ booster)", route: "IM upper arm, 2 doses 1 mo apart (1st preg)", note: "Freeze-sensitive! Use WHO Shake Test if freezing suspected." },
  ];

  const ANC = [
    { wk: "≤12 wk", focus: "Confirm pregnancy, baseline labs (Hb, BG/Rh, HIV, Syphilis, urine), start folic acid, calculate EDD (Naegele's). [WHO: ≤12 wk]" },
    { wk: "≤16 wk", focus: "Nepal FWD early 2nd-contact check: BP, weight, urine, iron-folic acid start, albendazole planning, counsel danger signs. [WHO differs: 20 wk]" },
    { wk: "20–24 wk", focus: "Systemic exam, fundal height (~umbilicus at 20 wk), FHS, anomaly USG, calcium/iron adherence, Td-1/Td-2 check. [WHO: 26 wk]" },
    { wk: "28 wk", focus: "Screen GDM & preeclampsia (BP + proteinuria), repeat Hb/urine, Rh anti-D if Rh−, monitor fetal growth & kicks. [WHO: 30 wk]" },
    { wk: "32 wk", focus: "BP, edema, urine, fundal height, fetal movement, Birth Preparedness & Complication Readiness (BPCR). [WHO: 34 wk]" },
    { wk: "34 wk", focus: "Leopold maneuvers (lie/presentation), anemia & hypertension check, newborn care counseling. [WHO: 36 wk]" },
    { wk: "36 wk", focus: "Confirm presentation (breech/cephalic referral!), finalize delivery site, blood donor & transport plan. [WHO: 38 wk]" },
    { wk: "38–40 wk", focus: "Term check-up, maternal/fetal well-being, danger signs, EBF & 7.1% CHX cord care; plan post-dates referral. [WHO: 40 wk]" },
  ];

  const WASTE = [
    { name: "Green", bg: "#166534", fg: "#ffffff", type: "General (Non-hazardous)", ex: "Food scraps, paper, packaging, office waste" },
    { name: "Yellow", bg: "#ca8a04", fg: "#111827", type: "Infectious", ex: "Blood-soaked swabs, dressings, lab cultures" },
    { name: "Red", bg: "#b91c1c", fg: "#ffffff", type: "Highly Infectious / Pathological", ex: "Human tissues, organs, placenta, body parts" },
    { name: "White", bg: "#f1f5f9", fg: "#0f172a", type: "Sharps (Puncture-Proof)", ex: "Needles, blades, broken glass (fill ≤ 3/4, no recap!)" },
    { name: "Blue", bg: "#1d4ed8", fg: "#ffffff", type: "Pharmaceutical / Vials", ex: "Expired drugs, vaccine vials, drug containers" },
    { name: "Black", bg: "#1e293b", fg: "#f8fafc", type: "Hazardous Chemical", ex: "Lab reagents, toxic solvents, chemical waste" },
  ];

  const FLIP_SETS = [
    { group: "Anti-TB (DOTS)", items: [
      ["Isoniazid (INH)", "Peripheral neuropathy (prevent with Vitamin B6!) + hepatotoxicity"],
      ["Rifampicin (R)", "Harmless orange-red urine/tears + hepatotoxicity + enzyme inducer"],
      ["Pyrazinamide (Z)", "Hyperuricemia / gout + hepatotoxicity"],
      ["Ethambutol (E)", "'E' for Eyes — optic neuritis (red-green color loss)"],
      ["Streptomycin (S)", "Ototoxicity (CN VIII) & nephrotoxicity (IM only)"],
    ]},
    { group: "Antidotes", items: [
      ["Heparin", "Protamine sulfate"],
      ["Warfarin", "Vitamin K (phytonadione)"],
      ["Opioids / Morphine", "Naloxone"],
      ["Organophosphates", "Atropine sulfate (+ pralidoxime)"],
      ["Paracetamol", "N-acetylcysteine (NAC)"],
      ["Magnesium Sulfate (MgSO₄)", "10% Calcium Gluconate (1 g / 10 mL IV slowly)"],
      ["Benzodiazepines", "Flumazenil"],
      ["Digoxin", "Digoxin immune Fab (Digibind)"],
    ]},
    { group: "Constitution & Office", items: [
      ["Art 35", "Right to free basic health, emergency care & clean water/sanitation"],
      ["Art 38(2)", "Safe motherhood & reproductive health rights"],
      ["Schedule 8", "Local Level exclusive power: basic health & sanitation"],
      ["Art 238 / 240 / 242", "CIAA (238) · Auditor General (240) · PSC (242) — 6 yr / age 65"],
      ["Art 245 / 248", "Election Commission (245) · NHRC (248)"],
      ["RTI Act 2064 (Sec 7)", "General info: 15 days · Life/liberty: 24 hours"],
      ["Darta / Chalani", "Darta = incoming register · Chalani = outgoing dispatch"],
      ["Tippani / Tok Aadesh", "Tippani = decision memo · Tok Aadesh = margin order"],
    ]},
    { group: "2083 Updates & Nursing Theorists", items: [
      ["MoHFS (Baisakh 30, 2083)", "Former MoHP renamed Ministry of Health and Food Safety (स्वास्थ्य तथा खाद्य स्वच्छता मन्त्रालय)"],
      ["Aama Surakshya Rates", "Facility: Normal 2,500 · Complicated 4,000 · CS 10,000 | Transport: Mtn 3,000 · Hill 2,000 · Tarai 1,000"],
      ["HIB 100% Free Premium", "70+ elderly, HIV/AIDS, MDR-TB, Leprosy, severe disability, ultra-poor (red card) | FCHV = 50% off"],
      ["Abortion Act 2075", "≤12 wk on request · ≤28 wk special legal/medical cases (sex-selection strictly illegal)"],
      ["Good Gov Act Sec 25", "Mandatory prominent display of Citizen's Charter (नागरिक वडापत्र)"],
      ["Orem / Roy / Neuman", "Orem = Self-Care Deficit · Roy = Adaptation · Neuman = Systems Model"],
      ["Henderson / Abdellah / Peplau", "Henderson = 14 Needs · Abdellah = 21 Problems · Peplau = Interpersonal"],
      ["Sugauli Treaty", "Ratified March 4, 1816 — Kali (Mahakali) River western boundary"],
    ]},
  ];

  const REPEAT_ROWS = [
    ["7 / 7", "Electrolytes (Na⁺/K⁺/Ca²⁺) & ABG", "BPKMCH, Civil 2071, Gandaki, 150 Qs, Cheat100, 80/20, StudyGuide"],
    ["7 / 7", "CPR 30:2 · GCS · High Fowler's", "All 7 analyzed papers & compilations"],
    ["6 / 7", "TB / DOTS · Rifampicin · INH+B6 · Mantoux", "Civil 2071, Gandaki, 150 Qs, Cheat100, 80/20, StudyGuide"],
    ["6 / 7", "Insulin · DKA · Hypoglycemia", "BPKMCH, Civil 2071, 150 Qs, Cheat100, 80/20, StudyGuide"],
    ["6 / 7", "Hallucination · Delusion · Lithium", "Civil 2071, Gandaki, 150 Qs, Cheat100, 80/20, StudyGuide"],
    ["5 / 7", "BCG / NIP / Penta / fIPV / Cold Chain", "Gandaki + all 4 master compilations"],
    ["5 / 7", "ORS (245 mOsm/L) · Plan A/B/C", "Civil 2071 + all 4 master compilations"],
    ["5 / 7", "Burns (Rule of Nines · Parkland)", "Civil 2071 + all 4 master compilations"],
    ["5 / 7", "Blood transfusion reaction & Vitamins", "Gandaki + all 4 master compilations"],
    ["4 / 7", "PPH / AMTSL · Eclampsia / MgSO₄ · Partograph", "All 4 master compilations"],
    ["4 / 7", "Hand hygiene · Antidotes · IMNCI · MUAC", "BPKMCH + compilations"],
    ["4 / 7", "POSDCORB · Fayol/Taylor/Weber · Art 35 · NDHS", "All 4 master compilations"],
  ];

  const PLAN_ROWS = [
    ["MMR (/100k live births)", "151", "85", "70 (SDG 2030)"],
    ["NMR (/1k live births)", "21", "13", "12 (SDG 2030)"],
    ["IMR (/1k live births)", "28", "—", "NDHS 2022"],
    ["U5MR (/1k live births)", "33", "22", "25 (SDG 2030)"],
    ["U5 Stunting", "25%", "17%", "16th Plan"],
    ["Full Immunization", "80%", "95%", "16th Plan"],
    ["Health Insurance", "21%", "70%", "Renewal 69%→90%"],
    ["Facility ≤ 30 min", "77%", "86%–90%", "Differs by NPC table"],
    ["Life Expectancy", "71.3 yr", "73.0 yr", "16th Plan"],
  ];

  function el(tag, attrs = {}, ...children) {
    const n = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) {
      if (k === "class") n.className = v;
      else if (k === "text") n.textContent = v;
      else if (k.startsWith("on") && typeof v === "function") n.addEventListener(k.slice(2), v);
      else if (v !== false && v != null) n.setAttribute(k, v === true ? "" : String(v));
    }
    for (const c of children) if (c != null) n.append(typeof c === "string" ? document.createTextNode(c) : c);
    return n;
  }

  function svgEl(tag, attrs = {}, ...children) {
    const n = document.createElementNS("http://www.w3.org/2000/svg", tag);
    for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, String(v));
    for (const c of children) if (c != null) n.append(c);
    return n;
  }

  function buildNIPCard() {
    const card = el("div", { class: "card stack-sm" },
      el("h3", { text: "1. Nepal NIP Immunization Timeline & VVM Stages" }),
      el("p", { class: "hint", text: "Tap an age to check vaccines, route, and exam traps:" }),
    );
    const detail = el("div", { class: "lab-detail" });
    const strip = el("div", { class: "chip-strip" });

    function select(idx) {
      [...strip.children].forEach((b, i) => b.classList.toggle("is-active", i === idx));
      const item = NIP[idx];
      detail.textContent = "";
      detail.append(
        el("strong", { text: `${item.age}: ${item.vaccines}` }),
        el("p", { class: "hint", text: `Route / Site: ${item.route}` }),
        el("p", { style: "margin:0.25rem 0 0;font-size:0.88rem", text: item.note }),
      );
    }

    NIP.forEach((item, idx) => {
      strip.append(el("button", { type: "button", class: "chip-btn", text: item.age, onclick: () => select(idx) }));
    });

    // Inline SVG for VVM Stages 1-4
    const vvmRow = el("div", { class: "vvm-grid" });
    const stages = [
      { n: 1, sq: "#f8fafc", lbl: "Stage 1: USE", ok: true, desc: "Lighter than circle" },
      { n: 2, sq: "#a78bfa", lbl: "Stage 2: USE", ok: true, desc: "Still lighter (use first)" },
      { n: 3, sq: "#5b21b6", lbl: "Stage 3: DISCARD", ok: false, desc: "Matches circle!" },
      { n: 4, sq: "#2e1065", lbl: "Stage 4: DISCARD", ok: false, desc: "Darker than circle!" },
    ];
    for (const s of stages) {
      const svg = svgEl("svg", { viewBox: "0 0 60 60", width: "52", height: "52", "aria-hidden": "true" },
        svgEl("circle", { cx: "30", cy: "30", r: "26", fill: "#5b21b6", stroke: "#cbd5e1", "stroke-width": "2" }),
        svgEl("rect", { x: "20", y: "20", width: "20", height: "20", fill: s.sq }),
      );
      vvmRow.append(el("div", { class: "vvm-item" },
        svg,
        el("strong", { class: s.ok ? "txt-ok" : "txt-bad", text: s.lbl }),
        el("span", { class: "hint", style: "font-size:0.75rem", text: s.desc }),
      ));
    }

    select(4); // highlight high-yield 9 mo trap by default!
    card.append(strip, detail, el("h4", { style: "margin:0.5rem 0 0.25rem;font-size:0.9rem", text: "VVM Heat-Exposure Indicator (Discard Stages 3 & 4)" }), vvmRow);
    return card;
  }

  function buildANCCard() {
    const card = el("div", { class: "card stack-sm" },
      el("h3", { text: "2. Nepal FWD 8-Contact ANC Schedule (vs WHO Global)" }),
      el("p", { class: "hint", text: "Nepal FWD adapted: ≤12, ≤16, 20–24, 28, 32, 34, 36, 38–40 wk. Tap any contact:" }),
    );
    const strip = el("div", { class: "chip-strip" });
    const detail = el("div", { class: "lab-detail" });
    function select(idx) {
      [...strip.children].forEach((b, i) => b.classList.toggle("is-active", i === idx));
      detail.textContent = "";
      detail.append(
        el("strong", { text: `Contact ${idx + 1} (${ANC[idx].wk})` }),
        el("p", { style: "margin:0.2rem 0 0;font-size:0.88rem", text: ANC[idx].focus }),
      );
    }
    ANC.forEach((a, i) => strip.append(el("button", { type: "button", class: "chip-btn", text: `${i + 1}: ${a.wk}`, onclick: () => select(i) })));
    select(0);
    card.append(strip, detail);
    return card;
  }

  function buildABGDecoder() {
    const card = el("div", { class: "card stack-sm" },
      el("h3", { text: "3. Interactive ABG Rapid Decoder" }),
      el("p", { class: "hint", text: "Drag sliders or tap a clinical preset:" }),
    );
    const phIn = el("input", { type: "range", min: "7.00", max: "7.65", step: "0.01", value: "7.30", "aria-label": "pH" });
    const co2In = el("input", { type: "range", min: "15", max: "75", step: "1", value: "52", "aria-label": "PaCO2" });
    const hcoIn = el("input", { type: "range", min: "8", max: "42", step: "1", value: "24", "aria-label": "HCO3" });
    const phVal = el("strong"), co2Val = el("strong"), hcoVal = el("strong");
    const out = el("div", { class: "lab-detail" });

    function update() {
      const ph = parseFloat(phIn.value), co2 = parseInt(co2In.value, 10), hco = parseInt(hcoIn.value, 10);
      phVal.textContent = ph.toFixed(2);
      co2Val.textContent = `${co2} mmHg`;
      hcoVal.textContent = `${hco} mEq/L`;

      const phState = ph < 7.35 ? "acid" : ph > 7.45 ? "alk" : "norm";
      const co2State = co2 > 45 ? "acid" : co2 < 35 ? "alk" : "norm";
      const hcoState = hco < 22 ? "acid" : hco > 26 ? "alk" : "norm";

      let title = "Normal ABG", clue = "All 3 values inside normal range (pH 7.35–7.45, PaCO₂ 35–45, HCO₃⁻ 22–26).";
      if (phState !== "norm") {
        const respMatch = co2State === phState;
        const metMatch = hcoState === phState;
        const label = phState === "acid" ? "Acidosis" : "Alkalosis";
        if (respMatch && metMatch) {
          title = `Mixed Respiratory + Metabolic ${label}`;
          clue = "Both PaCO₂ and HCO₃⁻ push pH in the same abnormal direction.";
        } else if (respMatch) {
          const comp = hcoState !== "norm" && hcoState !== phState ? "Partially Compensated" : "Uncompensated";
          title = `${comp} Respiratory ${label}`;
          clue = phState === "acid" ? "Causes: COPD, opioid OD, hypoventilation, asthma exhaustion." : "Causes: anxiety/hyperventilation, panic, early salicylate toxicity.";
        } else if (metMatch) {
          const comp = co2State !== "norm" && co2State !== phState ? "Partially Compensated" : "Uncompensated";
          title = `${comp} Metabolic ${label}`;
          clue = phState === "acid" ? "Causes: DKA, diarrhea, renal failure, lactic acidosis." : "Causes: vomiting, NG suction, excess diuretics/antacids.";
        } else {
          title = `Primary ${label} (check lab values)`;
          clue = "Neither PaCO₂ nor HCO₃⁻ alone explains the pH shift.";
        }
      } else if (co2State !== "norm" || hcoState !== "norm") {
        const lean = ph < 7.4 ? "acid" : "alk";
        const driver = co2State === lean ? "Respiratory" : hcoState === lean ? "Metabolic" : "Mixed";
        title = `Fully Compensated ${driver} ${lean === "acid" ? "Acidosis" : "Alkalosis"}`;
        clue = "pH returned inside 7.35–7.45 while both PaCO₂ and HCO₃⁻ remain abnormal (lean relative to 7.40).";
      }
      out.textContent = "";
      out.append(el("strong", { text: title }), el("p", { class: "hint", style: "margin:0.2rem 0 0", text: clue }));
    }

    const presets = el("div", { class: "chip-strip" },
      ...[
        ["COPD (Resp Acid)", 7.30, 52, 24],
        ["DKA (Part. Metab Acid)", 7.22, 28, 12],
        ["Panic (Resp Alk)", 7.52, 28, 24],
        ["Vomiting (Metab Alk)", 7.50, 44, 34],
      ].map(([lbl, p, c, h]) => el("button", {
        type: "button", class: "chip-btn", text: lbl,
        onclick: () => { phIn.value = p; co2In.value = c; hcoIn.value = h; update(); },
      })),
    );
    [phIn, co2In, hcoIn].forEach((i) => i.addEventListener("input", update));
    update();

    card.append(
      presets,
      el("label", { class: "slider-row" }, el("span", { text: "pH (7.35–7.45)" }), phVal, phIn),
      el("label", { class: "slider-row" }, el("span", { text: "PaCO₂ (35–45)" }), co2Val, co2In),
      el("label", { class: "slider-row" }, el("span", { text: "HCO₃⁻ (22–26)" }), hcoVal, hcoIn),
      out,
    );
    return card;
  }

  function buildIMNCIClassifier() {
    const card = el("div", { class: "card stack-sm" },
      el("h3", { text: "4. Interactive IMNCI Cough / Pneumonia Classifier" }),
      el("p", { class: "hint", text: "Check fast-breathing cutoffs (<2 mo ≥60, 2–12 mo ≥50, 1–5 yr ≥40):" }),
    );
    const ageSel = el("select", { "aria-label": "Child age band" },
      el("option", { value: "lt2", text: "Under 2 months (cutoff ≥ 60)" }),
      el("option", { value: "2to12", text: "2 to 12 months (cutoff ≥ 50)", selected: true }),
      el("option", { value: "1to5", text: "12 months to 5 years (cutoff ≥ 40)" }),
    );
    const rrIn = el("input", { type: "number", min: "10", max: "120", value: "48", "aria-label": "Breaths per minute", style: "width:5.5rem" });
    const chkIndraw = el("input", { type: "checkbox" });
    const chkDanger = el("input", { type: "checkbox" });
    const out = el("div", { class: "lab-detail" });

    function update() {
      const rr = parseInt(rrIn.value, 10) || 0;
      const cutoff = ageSel.value === "lt2" ? 60 : ageSel.value === "2to12" ? 50 : 40;
      const fast = rr >= cutoff;
      out.className = "lab-detail";
      out.textContent = "";
      if (chkDanger.checked) {
        out.classList.add("box-pink");
        out.append(el("strong", { text: "PINK — Severe Pneumonia / Very Severe Disease" }), el("p", { style: "margin:0.2rem 0 0;font-size:0.88rem", text: "Give FIRST dose appropriate antibiotic + URGENT hospital referral + keep warm/prevent hypoglycemia." }));
      } else if (chkIndraw.checked || fast) {
        out.classList.add("box-yellow");
        out.append(el("strong", { text: `YELLOW — Pneumonia (${fast ? `Fast breathing: ${rr} ≥ ${cutoff}` : "Chest indrawing"})` }), el("p", { style: "margin:0.2rem 0 0;font-size:0.88rem", text: "Oral amoxicillin per age/weight + soothing home care + danger-sign counseling + follow-up in 2–3 days." }));
      } else {
        out.classList.add("box-green");
        out.append(el("strong", { text: `GREEN — Cough / Cold: No Pneumonia (${rr} < ${cutoff})` }), el("p", { style: "margin:0.2rem 0 0;font-size:0.88rem", text: "Safe home remedy, keep breastfeeding/fluids, return immediately if fast breathing or danger signs develop." }));
      }
    }
    [ageSel, rrIn, chkIndraw, chkDanger].forEach((n) => n.addEventListener("input", update));
    update();

    card.append(
      el("div", { class: "btn-row" }, ageSel, el("label", { class: "btn-row", style: "gap:0.35rem" }, el("span", { class: "hint", text: "RR/min:" }), rrIn)),
      el("label", { class: "checkbox-row" }, chkIndraw, el("span", { text: "Lower chest wall indrawing" })),
      el("label", { class: "checkbox-row" }, chkDanger, el("span", { text: "Any general danger sign / stridor in calm child" })),
      out,
    );
    return card;
  }

  function buildBurnsCard() {
    const card = el("div", { class: "card stack-sm" },
      el("h3", { text: "5. Adult Rule of Nines & Parkland Fluid Calculator" }),
      el("p", { class: "hint", text: "Tap burned body areas to sum %TBSA:" }),
    );
    const ZONES = [
      { id: "head", label: "Head & Neck", pct: 9, x: 42, y: 8, w: 36, h: 30 },
      { id: "front", label: "Front Trunk", pct: 18, x: 36, y: 42, w: 48, h: 58 },
      { id: "rarm", label: "R Arm", pct: 9, x: 12, y: 42, w: 20, h: 60 },
      { id: "larm", label: "L Arm", pct: 9, x: 88, y: 42, w: 20, h: 60 },
      { id: "per", label: "Perineum", pct: 1, x: 50, y: 103, w: 20, h: 15 },
      { id: "rleg", label: "R Leg", pct: 18, x: 36, y: 121, w: 22, h: 72 },
      { id: "lleg", label: "L Leg", pct: 18, x: 62, y: 121, w: 22, h: 72 },
      { id: "back", label: "Back Trunk", pct: 18, x: 144, y: 42, w: 48, h: 58 },
    ];
    const selected = new Set(["front", "rarm", "larm"]); // classic 36% MCQ example
    const wtIn = el("input", { type: "number", min: "20", max: "150", value: "60", "aria-label": "Patient weight in kg", style: "width:5rem" });
    const out = el("div", { class: "lab-detail" });
    const chips = el("div", { class: "chip-strip" });

    const svg = svgEl("svg", { viewBox: "0 0 208 202", class: "burns-svg", role: "group", "aria-label": "Clickable body surface zones" });
    const rects = {};
    for (const z of ZONES) {
      const r = svgEl("rect", {
        x: z.x, y: z.y, width: z.w, height: z.h, rx: 6,
        class: "burn-zone", tabindex: "0", role: "button",
        "aria-label": `${z.label} ${z.pct}%`,
      });
      r.addEventListener("click", () => toggle(z.id));
      r.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); toggle(z.id); } });
      rects[z.id] = r;
      svg.append(r);
      const t = svgEl("text", { x: z.x + z.w / 2, y: z.y + z.h / 2 + 3.5, "text-anchor": "middle", class: "burn-lbl" });
      t.textContent = z.pct + "%";
      svg.append(t);
    }
    const frontLbl = svgEl("text", { x: 60, y: 200, "text-anchor": "middle", class: "burn-cap" });
    frontLbl.textContent = "Front";
    const backLbl = svgEl("text", { x: 168, y: 34, "text-anchor": "middle", class: "burn-cap" });
    backLbl.textContent = "Back";
    svg.append(frontLbl, backLbl);

    const chipEls = {};
    for (const z of ZONES) {
      const b = el("button", { type: "button", class: "chip-btn", text: `${z.label} (${z.pct}%)`, onclick: () => toggle(z.id) });
      chipEls[z.id] = b;
      chips.append(b);
    }

    function toggle(id) {
      if (selected.has(id)) selected.delete(id); else selected.add(id);
      render();
    }
    function render() {
      let tbsa = 0;
      for (const z of ZONES) {
        const on = selected.has(z.id);
        if (on) tbsa += z.pct;
        rects[z.id].classList.toggle("is-on", on);
        chipEls[z.id].classList.toggle("is-active", on);
      }
      const kg = Math.max(1, parseFloat(wtIn.value) || 60);
      const total = Math.round(4 * kg * tbsa);
      out.textContent = "";
      out.append(
        el("strong", { text: `Total TBSA: ${tbsa}% · Parkland RL (24 hr): ${total.toLocaleString()} mL` }),
        el("p", { class: "hint", style: "margin:0.2rem 0 0", text: `First 8 hr (from burn time): ${Math.round(total / 2).toLocaleString()} mL · Next 16 hr: ${Math.round(total / 2).toLocaleString()} mL (formula: 4 mL × kg × %TBSA).` }),
      );
    }
    wtIn.addEventListener("input", render);
    render();

    card.append(
      el("div", { class: "burns-layout" },
        svg,
        el("div", { class: "stack-sm", style: "flex:1;min-inline-size:200px" },
          el("label", { class: "btn-row", style: "gap:0.4rem" }, el("span", { class: "hint", text: "Weight (kg):" }), wtIn),
          chips,
          out,
        ),
      ),
    );
    return card;
  }

  function buildMathTrainer() {
    const card = el("div", { class: "card stack-sm" },
      el("h3", { text: "6. No-Calculator Trainer (IV Drip & Naegele's Rule)" }),
      el("p", { class: "hint", text: "PSC bans calculators! Practice mental shortcuts until instant:" }),
    );
    const ivBox = el("div", { class: "lab-detail stack-sm" });
    const eddBox = el("div", { class: "lab-detail stack-sm" });

    function newIV() {
      const vols = [500, 1000, 1500, 2000];
      const hrs = [4, 6, 8, 12];
      const dfs = [15, 20, 60];
      const v = vols[Math.floor(Math.random() * vols.length)];
      const h = hrs[Math.floor(Math.random() * hrs.length)];
      const df = dfs[Math.floor(Math.random() * dfs.length)];
      const ans = Math.round((v * df) / (h * 60));
      const shortcut = df === 15 ? `${v / h} ÷ 4` : df === 20 ? `${v / h} ÷ 3` : `${v / h} × 1`;
      const rev = el("p", { hidden: true, class: "hint", style: "margin:0", text: `Answer: ${ans} gtt/min · Mental shortcut (${df} gtt/mL): mL/hr = ${(v / h).toFixed(1)}, then ${shortcut} = ${((v * df) / (h * 60)).toFixed(1)} → ${ans}` });
      ivBox.textContent = "";
      ivBox.append(
        el("strong", { text: `IV Drip: ${v} mL over ${h} hr (${df} gtt/mL)` }),
        el("div", { class: "btn-row" },
          el("button", { type: "button", class: "btn-secondary btn-sm", text: "Show Shortcut", onclick: () => { rev.hidden = !rev.hidden; } }),
          el("button", { type: "button", class: "btn-ghost btn-sm", text: "New Problem", onclick: newIV }),
        ),
        rev,
      );
    }

    const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
    function newEDD() {
      const m = Math.floor(Math.random() * 12);
      const d = 1 + Math.floor(Math.random() * 24);
      const eddDate = new Date(Date.UTC(2026, m, d + 7));
      eddDate.setUTCMonth(eddDate.getUTCMonth() - 3 + 12);
      const ans = `${MONTHS[eddDate.getUTCMonth()]} ${eddDate.getUTCDate()}`;
      const rev = el("p", { hidden: true, class: "hint", style: "margin:0", text: `EDD: ${ans} (LMP +7 days = ${d + 7}, −3 months from ${MONTHS[m]})` });
      eddBox.textContent = "";
      eddBox.append(
        el("strong", { text: `Naegele's Rule: LMP = ${MONTHS[m]} ${d}` }),
        el("div", { class: "btn-row" },
          el("button", { type: "button", class: "btn-secondary btn-sm", text: "Show EDD", onclick: () => { rev.hidden = !rev.hidden; } }),
          el("button", { type: "button", class: "btn-ghost btn-sm", text: "New Date", onclick: newEDD }),
        ),
        rev,
      );
    }
    newIV();
    newEDD();
    card.append(el("div", { class: "two-col" }, ivBox, eddBox));
    return card;
  }

  function buildWasteBins() {
    const grid = el("div", { class: "waste-grid" });
    for (const w of WASTE) {
      grid.append(el("div", { class: "waste-bin", style: `background:${w.bg};color:${w.fg}` },
        el("strong", { text: w.name }),
        el("span", { style: "font-size:0.82rem;font-weight:700", text: w.type }),
        el("span", { style: "font-size:0.76rem;opacity:0.92", text: w.ex }),
      ));
    }
    return el("div", { class: "card stack-sm" },
      el("h3", { text: "7. Nepal 2020/2022 Hospital Waste Color Bins" }),
      grid,
    );
  }

  function buildFlipAndPlan() {
    const wrap = el("div", { class: "stack" });
    const planTable = el("table", { class: "weak-table" },
      el("thead", {}, el("tr", {}, el("th", { text: "Indicator" }), el("th", { text: "Baseline" }), el("th", { text: "16th Plan (85/86)" }), el("th", { text: "Note" }))),
      el("tbody", {}, ...PLAN_ROWS.map((r) => el("tr", {}, el("th", { scope: "row", text: r[0] }), el("td", { text: r[1] }), el("td", { text: r[2] }), el("td", { text: r[3] })))),
    );
    wrap.append(el("div", { class: "card stack-sm" },
      el("h3", { text: "8. NDHS 2022 vs 16th Periodic Plan Targets" }),
      el("div", { class: "table-wrapper", tabindex: "0", role: "region", "aria-label": "16th Plan health targets" }, planTable),
    ));

    for (const set of FLIP_SETS) {
      const grid = el("div", { class: "flip-grid" });
      for (const [front, back] of set.items) {
        const ans = el("span", { class: "hint", hidden: true, text: back });
        grid.append(el("button", {
          type: "button", class: "flip-card",
          onclick: () => { ans.hidden = !ans.hidden; },
        }, el("strong", { text: front }), el("span", { class: "flip-tap", text: "Tap to reveal" }), ans));
      }
      wrap.append(el("div", { class: "card stack-sm" },
        el("h3", { text: set.group + " (Tap-to-Reveal Cards)" }),
        grid,
      ));
    }
    return wrap;
  }

  function buildExamGuideCard() {
    const routine = el("table", { class: "weak-table" },
      el("thead", {}, el("tr", {}, el("th", { text: "Component" }), el("th", { text: "Schedule / Format" }), el("th", { text: "Key Rule" }))),
      el("tbody", {},
        el("tr", {}, el("th", { scope: "row", text: "Paper I (Obj.)" }), el("td", { text: "Falgun 8 · 1:00–1:45 PM (45 min)" }), el("td", { text: "50×2 = 100m (pass 40) · −0.40 wrong · CAPITAL A/B/C/D · BLACK INK ONLY · NO IQ/calc" })),
        el("tr", {}, el("th", { scope: "row", text: "Paper II (Subj.)" }), el("td", { text: "Falgun 8 · 2:15–4:30 PM (2h 15m)" }), el("td", { text: "12×5 + 4×10 = 100m (pass 40) · Separate Booklets A (U1–4) & B (U5–9)" })),
        el("tr", {}, el("th", { scope: "row", text: "Interview + Total" }), el("td", { text: "30 marks → Grand Total 230" }), el("td", { text: "Notice 1097/083-84: 485 seats (KTM 481 · PKR 1 · Dipayal 3)" })),
        el("tr", {}, el("th", { scope: "row", text: "Apply / License" }), el("td", { text: "Normal: Poush 14, 2083 (Rs 700 + 200/group)" }), el("td", { text: "Double: Poush 21 · Active NNC license required by Poush 14 · Center LOCKED" })),
        el("tr", {}, el("th", { scope: "row", text: "3-Mo Law Cutoff" }), el("td", { text: "≈ Kartik 8, 2083 BS (Note 11)" }), el("td", { text: "EV guessing: 4-opt +0.20 · 3-opt +0.40 · 50/50 +0.80!" })),
      ),
    );
    const updates = el("ul", { class: "p2-points" },
      el("li", { text: "2083 Rename: MoHP → Ministry of Health and Food Safety (MoHFS), Baisakh 30, 2083." }),
      el("li", { text: "NIP fixes (older PDFs WRONG): BCG = upper RIGHT arm · fIPV = 14 wk & 9 mo (upper RIGHT arm) · JE = upper RIGHT thigh · HPV = 1 dose Grade 6/age 10." }),
      el("li", { text: "8-ANC fix: Nepal FWD = ≤12, ≤16, 20–24, 28, 32, 34, 36, 38–40 wk (WHO global differs: 12, 20, 26, 30, 34, 36, 38, 40)." }),
      el("li", { text: "Census 2078 literacy: 76.2% official NSO final (M 83.6%, F 69.4%; early summaries rounded 76.3%)." }),
      el("li", { text: "Aama Surakshya: Normal 2,500 · Complicated 4,000 · CS 10,000 | Transport: Mtn 3,000 · Hill 2,000 · Tarai 1,000." }),
    );
    return el("div", { class: "card stack-sm" },
      el("div", { class: "section-head", style: "margin:0" },
        el("h3", { style: "margin:0", text: "0. Exam Routine, Paper Type & 2083 Updates" }),
        el("button", { type: "button", class: "btn-secondary btn-sm no-print", text: "Print Cheat Sheet", onclick: () => window.print() }),
      ),
      el("div", { class: "table-wrapper", tabindex: "0", role: "region", "aria-label": "Exam routine and format" }, routine),
      el("strong", { style: "font-size:0.88rem", text: "Verified 2083 Updates & Coaching-PDF Error Catcher" }),
      updates,
    );
  }

  function buildRepeatRadarCard() {
    const tbl = el("table", { class: "weak-table" },
      el("thead", {}, el("tr", {}, el("th", { text: "Freq." }), el("th", { text: "High-Repeat Topic" }), el("th", { text: "Seen Across (all extra/)" }))),
      el("tbody", {}, ...REPEAT_ROWS.map((r) => el("tr", {}, el("th", { scope: "row", text: r[0] }), el("td", { text: r[1] }), el("td", { text: r[2] })))),
    );
    return el("div", { class: "card stack-sm" },
      el("h3", { text: "9. Repeat-Question Radar (7 Real Papers & Compilations)" }),
      el("p", { class: "hint", text: "Frequency across BPKMCH 2078, Civil 2071, Gandaki 2078, and the 4 master compilations in your local folder:" }),
      el("div", { class: "table-wrapper", tabindex: "0", role: "region", "aria-label": "Repeat question radar" }, tbl),
    );
  }

  window.renderStudyLab = function () {
    const root = document.getElementById("lab-root");
    if (!root || root.dataset.built) return;
    root.dataset.built = "1";
    root.append(
      buildExamGuideCard(),
      buildNIPCard(),
      buildANCCard(),
      buildABGDecoder(),
      buildIMNCIClassifier(),
      buildBurnsCard(),
      buildMathTrainer(),
      buildWasteBins(),
      buildFlipAndPlan(),
      buildRepeatRadarCard(),
    );
  };
})();
