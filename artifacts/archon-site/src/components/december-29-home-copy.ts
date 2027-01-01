import type { SiteLanguage } from "./accessibility-settings";

export type December29HomeCopy = {
  eyebrow: string;
  title: string;
  summary: [string, string];
  imageAlt: string;
  imageOpenLabel: string;
  imageLanguageNote: string;
  readAsTextLabel: string;
  priorLoss: string;
  newLoss: string;
  retained: string;
  notes: [string, string, string, string, string, string];
  linksLabel: string;
  researchLink: string;
  evidenceLink: string;
};

export const december29HomeCopy: Record<SiteLanguage, December29HomeCopy> = {
  "en-US": {
    eyebrow: "Synthetic evidence · December 29, 2026",
    title: "Learning without forgetting",
    summary: [
      "Can a small model learn something new without losing what it already knew? This early test tries EWC (Elastic Weight Consolidation), which discourages changes that mattered before, and deterministic rollback, which restores the exact earlier state after a rejected update.",
      "In a one-seed toy test, rollback stayed under the 0.160 earlier-task loss limit but accepted fewer updates (7/12, not 12/12) and fit the new task less well. The full gate picked no winner, and no Archon model was trained.",
    ],
    imageAlt: "English-language Archon LLM infographic dated December 29, 2026, Learning without forgetting. It depicts EWC, deterministic rollback, uncertainty gates, a Pareto selector and four synthetic arms; no actual Archon model training occurred.",
    imageOpenLabel: "Open the full-size graphic",
    imageLanguageNote: "The embedded infographic text is in English; its recorded values and research status are unchanged.",
    readAsTextLabel: "Read the graphic as text",
    priorLoss: "prior loss",
    newLoss: "new loss",
    retained: "accepted updates",
    notes: [
      "Stage 05, stability and plasticity: EWC (Elastic Weight Consolidation) penalizes changes to parameters important to prior tasks; deterministic rollback restores a verified toy snapshot; uncertainty gates reject candidates when required measurements are missing; the Pareto selector compares eligible trade-offs.",
      "One seed, 12 attempts per arm, lower loss is better. Registered prior-loss ceiling: 0.160. Compare only within groups with the same accepted-update count.",
      "C is a provisional loss-only pick, with the per-update risk gate inactive, among arms that accepted 7 updates. D retained the earlier task slightly better.",
      "The complete gate selected none in 12 populated cells of a post hoc grid: A and B fail retention and per-update risk was missing. 6 cells were not run.",
      "The cited reports record 14/14 focused Pareto-selector tests, 19/19 earlier rollback tests and 217/217 protected hashes. These checks were not rerun for this website update.",
      "Synthetic software results only. No actual Archon model training; model accuracy, memory and energy are unmeasured. Next: record risk for every proposed update.",
    ],
    linksLabel: "December 29 research links",
    researchLink: "See the research details",
    evidenceLink: "Read the cited evidence",
  },
  "en-GB": {
    eyebrow: "Synthetic evidence · December 29, 2026",
    title: "Learning without forgetting",
    summary: [
      "Can a small model learn something new without losing what it already knew? This early test tries EWC (Elastic Weight Consolidation), which discourages changes that mattered before, and deterministic rollback, which restores the exact earlier state after a rejected update.",
      "In a one-seed toy test, rollback stayed under the 0.160 earlier-task loss limit but accepted fewer updates (7/12, not 12/12) and fitted the new task less well. The full gate picked no winner, and no Archon model was trained.",
    ],
    imageAlt: "English-language Archon LLM infographic dated December 29, 2026, Learning without forgetting. It depicts EWC, deterministic rollback, uncertainty gates, a Pareto selector and four synthetic arms; no actual Archon model training occurred.",
    imageOpenLabel: "Open the full-size graphic",
    imageLanguageNote: "The embedded infographic text is in English; its recorded values and research status are unchanged.",
    readAsTextLabel: "Read the graphic as text",
    priorLoss: "prior loss",
    newLoss: "new loss",
    retained: "accepted updates",
    notes: [
      "Stage 05, stability and plasticity: EWC (Elastic Weight Consolidation) penalises changes to parameters important to prior tasks; deterministic rollback restores a verified toy snapshot; uncertainty gates reject candidates when required measurements are missing; the Pareto selector compares eligible trade-offs.",
      "One seed, 12 attempts per arm, lower loss is better. Registered prior-loss ceiling: 0.160. Compare only within groups with the same accepted-update count.",
      "C is a provisional loss-only pick, with the per-update risk gate inactive, among arms that accepted 7 updates. D retained the earlier task slightly better.",
      "The complete gate selected none in 12 populated cells of a post hoc grid: A and B fail retention and per-update risk was missing. 6 cells were not run.",
      "The cited reports record 14/14 focused Pareto-selector tests, 19/19 earlier rollback tests and 217/217 protected hashes. These checks were not rerun for this website update.",
      "Synthetic software results only. No actual Archon model training; model accuracy, memory and energy are unmeasured. Next: record risk for every proposed update.",
    ],
    linksLabel: "December 29 research links",
    researchLink: "See the research details",
    evidenceLink: "Read the cited evidence",
  },
  es: {
    eyebrow: "Evidencia sintética · 29 de diciembre de 2026",
    title: "Aprender sin olvidar",
    summary: [
      "¿Puede un modelo pequeño aprender algo nuevo sin perder lo que ya sabía? Esta prueba inicial explora EWC (consolidación elástica de pesos), que penaliza cambios antes importantes, y la reversión determinista, que restaura el estado anterior exacto tras rechazar una actualización.",
      "En una prueba ilustrativa con una sola semilla, la reversión se mantuvo por debajo del límite de pérdida anterior de 0.160, pero aceptó menos actualizaciones (7/12, no 12/12) y se ajustó peor a la tarea nueva. El filtro completo no eligió ganador y no se entrenó ningún modelo Archon.",
    ],
    imageAlt: "Infografía en inglés de Archon LLM, del 29 de diciembre de 2026, «Learning without forgetting». Muestra EWC, reversión determinista, filtros de incertidumbre, un selector de Pareto y cuatro variantes sintéticas; no se entrenó ningún modelo Archon real.",
    imageOpenLabel: "Abrir el gráfico a tamaño completo",
    imageLanguageNote: "El texto de la infografía incrustada está en inglés; sus valores registrados y el estado de la investigación no cambian.",
    readAsTextLabel: "Leer el gráfico como texto",
    priorLoss: "pérdida anterior",
    newLoss: "pérdida nueva",
    retained: "actualizaciones aceptadas",
    notes: [
      "Etapa 05, estabilidad y plasticidad: EWC (consolidación elástica de pesos) penaliza cambios en parámetros importantes para tareas anteriores; la reversión determinista restaura una instantánea sintética verificada; los filtros de incertidumbre rechazan candidatos cuando faltan mediciones necesarias; el selector de Pareto compara compromisos admisibles.",
      "Una semilla, 12 intentos por variante; una pérdida menor es mejor. Límite registrado para la pérdida anterior: 0.160. Compara solo grupos con el mismo número de actualizaciones aceptadas.",
      "C es una elección provisional basada solo en pérdidas, con el filtro de riesgo por actualización inactivo, entre las variantes que aceptaron 7 actualizaciones. D conservó algo mejor la tarea anterior.",
      "El filtro completo no eligió ninguna opción en las 12 celdas pobladas de una cuadrícula post hoc: A y B incumplen la conservación y faltaba el riesgo por actualización. No se ejecutaron 6 celdas.",
      "Los informes citados registran 14/14 pruebas específicas del selector de Pareto, 19/19 pruebas anteriores de reversión y 217/217 hashes protegidos. Estas comprobaciones no se repitieron para esta actualización del sitio.",
      "Solo son resultados de software sintético. No hubo entrenamiento de un modelo Archon real; no se midieron la precisión, la memoria ni la energía del modelo. Siguiente paso: registrar el riesgo de cada actualización propuesta.",
    ],
    linksLabel: "Enlaces de investigación del 29 de diciembre",
    researchLink: "Ver los detalles de la investigación",
    evidenceLink: "Leer la evidencia citada",
  },
  fr: {
    eyebrow: "Éléments synthétiques · 29 décembre 2026",
    title: "Apprendre sans oublier",
    summary: [
      "Un petit modèle peut-il apprendre quelque chose de nouveau sans perdre ce qu’il savait déjà ? Ce premier test examine EWC (consolidation élastique des poids), qui pénalise les changements auparavant importants, et la restauration déterministe, qui rétablit exactement l’état antérieur après le rejet d’une mise à jour.",
      "Dans un test jouet avec une seule graine, la restauration est restée sous la limite de perte antérieure de 0.160, mais a accepté moins de mises à jour (7/12, contre 12/12) et s’est moins bien ajustée à la nouvelle tâche. Le filtre complet n’a retenu aucun gagnant et aucun modèle Archon n’a été entraîné.",
    ],
    imageAlt: "Infographie Archon LLM en anglais, datée du 29 décembre 2026, Learning without forgetting. Elle présente EWC, la restauration déterministe, des filtres d’incertitude, un sélecteur de Pareto et quatre variantes synthétiques ; aucun modèle Archon réel n’a été entraîné.",
    imageOpenLabel: "Ouvrir le graphique en taille réelle",
    imageLanguageNote: "Le texte de l’infographie intégrée est en anglais ; ses valeurs consignées et le statut de recherche restent inchangés.",
    readAsTextLabel: "Lire le graphique sous forme de texte",
    priorLoss: "perte antérieure",
    newLoss: "nouvelle perte",
    retained: "mises à jour acceptées",
    notes: [
      "Étape 05, stabilité et plasticité : EWC (consolidation élastique des poids) pénalise les changements touchant des paramètres importants pour les tâches antérieures ; la restauration déterministe rétablit un instantané jouet vérifié ; les filtres d’incertitude rejettent les candidats si des mesures requises manquent ; le sélecteur de Pareto compare les compromis admissibles.",
      "Une graine, 12 tentatives par variante ; une perte plus faible est préférable. Plafond enregistré de perte antérieure : 0.160. Comparer uniquement les groupes ayant accepté le même nombre de mises à jour.",
      "C est un choix provisoire fondé uniquement sur les pertes, avec le filtre de risque par mise à jour désactivé, parmi les variantes ayant accepté 7 mises à jour. D a légèrement mieux conservé la tâche antérieure.",
      "Le filtre complet n’a rien sélectionné dans les 12 cellules renseignées d’une grille post hoc : A et B échouent au critère de conservation et le risque par mise à jour manque. 6 cellules n’ont pas été exécutées.",
      "Les rapports cités indiquent 14/14 tests ciblés du sélecteur de Pareto, 19/19 anciens tests de restauration et 217/217 empreintes protégées concordantes. Ces vérifications n’ont pas été relancées pour cette mise à jour du site.",
      "Résultats de logiciel synthétique uniquement. Aucun entraînement d’un modèle Archon réel ; exactitude du modèle, mémoire et énergie non mesurées. Prochaine étape : mesurer le risque de chaque mise à jour proposée.",
    ],
    linksLabel: "Liens de recherche du 29 décembre",
    researchLink: "Voir les détails de la recherche",
    evidenceLink: "Lire les éléments de preuve cités",
  },
  ja: {
    eyebrow: "合成データによる証拠 · 2026年12月29日",
    title: "忘れずに学ぶ",
    summary: [
      "小さなモデルは、以前の知識を失わずに新しいことを学べるでしょうか。初期テストでは、過去に重要だった変更を抑えるEWC（弾性重み統合）と、更新を却下した後に以前の状態を正確に戻す決定論的ロールバックを試します。",
      "単一シードの玩具テストでは、ロールバック群は以前のタスク損失上限0.160を下回りましたが、受け入れた更新は少なく（7/12、他は12/12）、新しいタスクへの適合も劣りました。完全なゲートは候補を選ばず、Archonモデルの学習も行っていません。",
    ],
    imageAlt: "2026年12月29日付のArchon LLM英語インフォグラフィック「Learning without forgetting」。EWC、決定論的ロールバック、不確実性ゲート、Paretoセレクター、4つの合成アームを示し、実際のArchonモデル学習は行われていないことを記しています。",
    imageOpenLabel: "画像を原寸で開く",
    imageLanguageNote: "埋め込みインフォグラフィックの文字は英語です。記録された値と研究状況は変更していません。",
    readAsTextLabel: "図の内容をテキストで読む",
    priorLoss: "以前の損失",
    newLoss: "新しいタスクの損失",
    retained: "受け入れた更新",
    notes: [
      "Stage 05、安定性と可塑性：EWC（弾性重み統合）は以前のタスクで重要だったパラメーターの変更にペナルティを与えます。決定論的ロールバックは検証済みの玩具スナップショットを復元します。不確実性ゲートは必要な測定値がない候補を拒否し、Paretoセレクターは適格なトレードオフを比較します。",
      "1シード、各アーム12回の試行。損失は小さいほど良好です。登録済みの以前のタスク損失上限：0.160。同じ数の更新を受け入れたグループ内でのみ比較してください。",
      "Cは更新ごとのリスクゲートを無効にした場合に限り、7回の更新を受け入れたアーム内で暫定的に損失だけを基準に選ばれます。Dのほうが以前のタスクをわずかに保持しました。",
      "事後グリッドの入力済み12セルでは、完全なゲートは何も選びませんでした。AとBは保持条件を満たさず、更新ごとのリスクも不明です。6セルは未実行です。",
      "引用先の報告には、Paretoセレクターの対象テスト14/14、過去のロールバックテスト19/19、保護ハッシュ一致217/217が記録されています。これらは今回のサイト更新では再実行していません。",
      "合成ソフトウェアの結果のみです。実際のArchonモデル学習はなく、モデル精度、メモリー、エネルギーは未測定です。次の手順は、提案された更新ごとにリスクを記録することです。",
    ],
    linksLabel: "12月29日の研究リンク",
    researchLink: "研究の詳細を見る",
    evidenceLink: "引用された証拠を読む",
  },
  ko: {
    eyebrow: "합성 근거 · 2026년 12월 29일",
    title: "잊지 않고 배우기",
    summary: [
      "작은 모델이 이미 알던 내용을 잃지 않고 새로운 것을 배울 수 있을까요? 초기 테스트는 이전에 중요했던 변경을 억제하는 EWC(탄력적 가중치 통합)와 업데이트가 거부된 뒤 정확히 이전 상태를 복원하는 결정론적 롤백을 살펴봅니다.",
      "단일 시드 장난감 테스트에서 롤백은 이전 작업 손실 한도 0.160 아래를 유지했지만, 수락한 업데이트는 더 적었고(7/12, 다른 방식은 12/12) 새 작업 적합도도 낮았습니다. 전체 게이트는 승자를 선택하지 않았으며 Archon 모델을 학습하지 않았습니다.",
    ],
    imageAlt: "2026년 12월 29일자 Archon LLM 영어 인포그래픽 ‘Learning without forgetting’. EWC, 결정론적 롤백, 불확실성 게이트, Pareto 선택기와 네 가지 합성 실험군을 보여 주며 실제 Archon 모델 학습은 없었다고 밝힙니다.",
    imageOpenLabel: "전체 크기 그래픽 열기",
    imageLanguageNote: "삽입된 인포그래픽 문구는 영어이며 기록된 값과 연구 상태는 바뀌지 않습니다.",
    readAsTextLabel: "그래픽을 텍스트로 읽기",
    priorLoss: "이전 작업 손실",
    newLoss: "새 작업 손실",
    retained: "수락한 업데이트",
    notes: [
      "Stage 05, 안정성과 가소성: EWC(탄력적 가중치 통합)는 이전 작업에서 중요했던 매개변수의 변경에 페널티를 줍니다. 결정론적 롤백은 검증된 장난감 스냅샷을 복원하고, 불확실성 게이트는 필요한 측정값이 없으면 후보를 거부하며, Pareto 선택기는 적격한 절충안을 비교합니다.",
      "시드 1개, 실험군당 시도 12회이며 손실이 낮을수록 좋습니다. 등록된 이전 작업 손실 상한은 0.160입니다. 수락한 업데이트 수가 같은 그룹끼리만 비교하세요.",
      "C는 업데이트별 위험 게이트를 비활성화했을 때만 7개 업데이트를 수락한 실험군 안에서 손실만 기준으로 임시 선택됩니다. D가 이전 작업을 조금 더 잘 유지했습니다.",
      "사후 그리드에서 값이 있는 12개 셀 중 전체 게이트는 아무 후보도 선택하지 않았습니다. A와 B는 보존 기준에 실패했고 업데이트별 위험값은 없었습니다. 6개 셀은 실행하지 않았습니다.",
      "인용된 보고서에는 Pareto 선택기 집중 테스트 14/14, 이전 롤백 테스트 19/19, 보호 해시 일치 217/217이 기록되어 있습니다. 이 사이트 업데이트에서는 재실행하지 않았습니다.",
      "합성 소프트웨어 결과뿐입니다. 실제 Archon 모델 학습은 없었으며 모델 정확도, 메모리, 에너지는 측정하지 않았습니다. 다음 단계는 제안된 업데이트마다 위험을 기록하는 것입니다.",
    ],
    linksLabel: "12월 29일 연구 링크",
    researchLink: "연구 세부 내용 보기",
    evidenceLink: "인용된 근거 읽기",
  },
  uk: {
    eyebrow: "Синтетичні докази · 29 грудня 2026 року",
    title: "Навчання без забування",
    summary: [
      "Чи може мала модель навчитися нового, не втративши вже відомого? У цьому ранньому тесті розглядають EWC (еластичну консолідацію ваг), що стримує зміни, важливі для попередніх завдань, і детермінований відкат, який точно відновлює попередній стан після відхилення оновлення.",
      "В іграшковому тесті з одним seed відкат утримав втрату попереднього завдання нижче межі 0.160, але прийняв менше оновлень (7/12, а не 12/12) і гірше підігнався до нового завдання. Повний фільтр не вибрав переможця, а модель Archon не навчали.",
    ],
    imageAlt: "Англомовна інфографіка Archon LLM від 29 грудня 2026 року «Learning without forgetting». Вона показує EWC, детермінований відкат, фільтри невизначеності, селектор Парето та чотири синтетичні варіанти; реального навчання моделі Archon не було.",
    imageOpenLabel: "Відкрити зображення у повному розмірі",
    imageLanguageNote: "Текст вбудованої інфографіки англійський; записані значення та статус дослідження не змінюються.",
    readAsTextLabel: "Прочитати графік як текст",
    priorLoss: "попередня втрата",
    newLoss: "нова втрата",
    retained: "прийняті оновлення",
    notes: [
      "Етап 05, стабільність і пластичність: EWC (еластична консолідація ваг) штрафує зміни параметрів, важливих для попередніх завдань; детермінований відкат відновлює перевірений іграшковий знімок; фільтри невизначеності відхиляють кандидатів, коли бракує потрібних вимірювань; селектор Парето порівнює допустимі компроміси.",
      "Один сід, 12 спроб на варіант; менша втрата краща. Зареєстрована межа попередньої втрати: 0.160. Порівнюйте лише групи з однаковою кількістю прийнятих оновлень.",
      "C — попередній вибір лише за втратами, коли фільтр ризику кожного оновлення вимкнений, серед варіантів із 7 прийнятими оновленнями. D трохи краще зберіг попереднє завдання.",
      "Повний фільтр не вибрав нічого у 12 заповнених комірках апостеріорної сітки: A і B не виконали умову збереження, а ризик кожного оновлення невідомий. 6 комірок не запускали.",
      "У цитованих звітах зазначено 14/14 цільових тестів селектора Парето, 19/19 попередніх тестів відкату та збіг 217/217 захищених хешів. Для цього оновлення сайту їх не повторювали.",
      "Лише результати синтетичного програмного тесту. Реальну модель Archon не навчали; точність моделі, пам’ять та енергію не вимірювали. Наступний крок: фіксувати ризик кожного запропонованого оновлення.",
    ],
    linksLabel: "Посилання на дослідження за 29 грудня",
    researchLink: "Переглянути опис дослідження",
    evidenceLink: "Прочитати цитовані докази",
  },
};
