import type { SiteLanguage } from "./accessibility-settings";
import "./research-rounds.css";

type RoundCopy = {
  title: string;
  description: string;
  criterion: string;
  checkpoint: string;
};

type ResearchCopy = {
  eyebrow: string;
  heading: string;
  intro: string;
  navLabel: string;
  roundsLabel: string;
  proposed: string;
  notRun: string;
  criteria: string;
  result: string;
  failure: string;
  evidence: string;
  checkpoint: string;
  pending: string;
  evidenceStatus: string;
  governanceHeading: string;
  governanceNote: string;
  probability: string;
  mathCore: string;
  ledger: string;
  human: string;
  roles: string;
  platform: string;
  platformNote: string;
  batteryTitle: string;
  baseline: string;
  stress: string;
  notMeasured: string;
  historical: string;
  fileSizes: string;
  fileReduction: string;
  rawCompletions: string;
  notAccuracy: string;
  utf8Title: string;
  utf8Detail: string;
  utf8Target: string;
  noTarget: string;
  backToRounds: string;
  rounds: RoundCopy[];
};

const backpropStages = [
  {
    title: "Scalar baseline",
    status: "Implemented · software fixture only",
    criterion: "Verify y = 3w, L = (3w − 12)², dL/dw = 18w − 72, exact 1/18 and 1/9 boundaries, governed rejection, finite-difference gradient, discard-and-hash rollback, and the toy INT8 mapping.",
    result: "Default w = 2.5 and η = 0.05 produce gradient −27, proposed delta +1.35, new w = 3.85, and loss 20.25 → 0.2025. This is an equation result, not a model-training result.",
    failure: "No neural-network, model-quality, energy, or device outcome is claimed at this stage. Any failed automated assertion remains a failure, not a passed experiment.",
    evidence: "Focused scalar tests use ±1e−7 finite-difference tolerance and ±1e−10 for named numeric fixtures. See the lab and source tests.",
    checkpoint: "V0.1 scalar teaching lab; no model checkpoint changed.",
  },
  {
    title: "Small-network chain rule",
    status: "Proposed · not run",
    criterion: "Use a frozen small network; compare analytic gradients with central finite differences and report per-layer gradient norms with fixed numerical tolerances.",
    result: "Not run; no measured result.",
    failure: "Not run; failure status is unknown, not zero.",
    evidence: "No linked experiment yet.",
    checkpoint: "Proposed; agree the fixture and tolerance before execution.",
  },
  {
    title: "G4LO-constrained updates",
    status: "Bounded toy implemented · multi-weight study proposed",
    criterion: "Exercise six heterogeneous proposed gates: target-loss improvement, frozen held-out anchor loss, session/attempt/rate policy, post-projection per-step and cumulative drift, explicit session approval plus binary mask, and preflight compute/validation budgets. Recheck mask and norms after projection.",
    result: "One-weight fixture: strict η=0.15 rejects before gradient work. Separately authorized clipped η=0.15 proposes raw δ=4.05, clips to δ=0.5, gives w=3 and target loss 20.25→9; frozen anchor loss 0→1 passes its declared tolerance.",
    failure: "The user's proposed update-governance mapping is not the canonical G4LO S meaning. The multi-weight optimizer comparison has not run; no neural-network or physical result is claimed.",
    evidence: "Bounded Stage 03 software tests and interactive toy are linked from Device Lab; they are not a durable G4LO Ledger or production ProofGate.",
    checkpoint: "One-weight software prototype only; matched gated-versus-SGD/Adam study remains proposed.",
  },
  {
    title: "Independent weight deltas",
    status: "Proposed · not run",
    criterion: "Bind a candidate delta to an immutable model hash, exact tensor names, shapes, dtypes, provenance, and resource limits; compare applying and discarding against original bytes.",
    result: "Not run. The current overlay is one scalar teaching value, not a neural parameter delta.",
    failure: "Not run; do not confuse a neural parameter delta with G4LO WeightDelta state/provenance records.",
    evidence: "No compatible model-delta implementation or linked test evidence.",
    checkpoint: "Future research only; current model weights remain unchanged.",
  },
  {
    title: "ProofGate regressions and Ledger rollback",
    status: "Proposed · not integrated",
    criterion: "Use a finite named regression suite with explicit tolerances, record changed outputs and failures, require explicit human approval before any promotion, and verify rollback by original bytes/hash.",
    result: "Not run. There is no Backprop Lab integration with production ProofGate or Anchor's state Ledger.",
    failure: "Not run; the local candidate panel is not authorization or an append-only Ledger.",
    evidence: "No linked integration evidence.",
    checkpoint: "Proposed; no promotion path exists in V0.1.",
  },
  {
    title: "Quantized compatibility",
    status: "Proposed · scalar preview only",
    criterion: "For a fixed compatible model and dataset, compare candidate quantized representations with the float reference using declared output tolerances, storage, memory, and timing measures.",
    result: "Only an illustrative scalar INT8 quantize/dequantize preview exists; it is not native INT8 compute or model evidence.",
    failure: "Model-level compatibility was not tested.",
    evidence: "Toy scalar cases show both a sub-half-scale change vanishing and another crossing a quantization bin.",
    checkpoint: "Model compatibility is proposed; no model weights were quantized here.",
  },
  {
    title: "Physical iPhone resources",
    status: "Proposed · physical test pending",
    criterion: "On a named iPhone/browser/build, repeat a fixed workload and record elapsed time, memory where exposed, battery observations, thermal state, offline behavior, and accessibility checks.",
    result: "Not run on a physical phone. Battery percentage is an observation, not direct energy measurement; thermal change is reportable only with an instrumented measurement.",
    failure: "Physical validation remains pending; unavailable readings must stay unknown.",
    evidence: "No physical iPhone run recorded.",
    checkpoint: "Await physical-device testing; browser simulation is not acceptance.",
  },
] as const;

const copy: Record<SiteLanguage, ResearchCopy> = {
  "en-US": {
    eyebrow: "Research plan / 01—07",
    heading: "Seven rounds. Evidence before claims.",
    intro: "A proposed research and testing sequence for an inspectable, resource-aware system. Each round stays open until its criteria, results, failures, and evidence can be reviewed.",
    navLabel: "Roadmap navigation",
    roundsLabel: "Seven proposed rounds",
    proposed: "PROPOSED",
    notRun: "NOT RUN",
    criteria: "Reproducible test criteria",
    result: "Measured result",
    failure: "Failure record",
    evidence: "Evidence",
    checkpoint: "Checkpoint",
    pending: "Pending — no run recorded",
    evidenceStatus: "No linked evidence yet",
    governanceHeading: "Intended governance doctrine",
    governanceNote: "These are intended roles in the governance doctrine, not proof that a complete Archon agent or integrated authorization system is implemented.",
    probability: "Probability proposes",
    mathCore: "MathCore validates",
    ledger: "Ledger remembers",
    human: "Human authorizes",
    roles: "Role key",
    platform: "First physical reference: iPhone",
    platformNote: "Physical acceptance remains pending. No phone benchmark is implied by these proposed rounds.",
    batteryTitle: "Battery measurement boundary",
    baseline: "Controlled baseline",
    stress: "Battery stress",
    notMeasured: "Neither is currently measured. Battery percentage is not an energy measurement.",
    historical: "Historical evidence · 4 December",
    fileSizes: "F32 384,120 bytes · experimental INT8 108,472 bytes",
    fileReduction: "File reduction: 71.8%",
    rawCompletions: "19/20 identical raw completions",
    notAccuracy: "Output agreement only; explicitly not accuracy.",
    utf8Title: "Historical direct-byte synthetic count-pair result",
    utf8Detail: "Earlier task-specific direct-byte pilot, not an architecture decision: seeds 11 / 22 / 33 scored 5/10, 2/10, and 3/10 complete pairs.",
    utf8Target: "Predeclared target: 9/10",
    noTarget: "None met the target.",
    backToRounds: "Back to round list",
    rounds: [
      { title: "Runtime", description: "Reliable local inference", criterion: "Replay a frozen prompt set from explicitly selected local model files; record load, first-token, completion, and error outcomes on the same runtime.", checkpoint: "Runtime and prompt-set versions recorded" },
      { title: "Quantization", description: "Compression versus accuracy", criterion: "Compare F32 and experimental INT8 files on identical prompts and decoding settings; score against independent expected answers, separately from raw-output agreement.", checkpoint: "Both file formats and scoring procedure identified" },
      { title: "Device constraints", description: "Time, battery, memory, and heat", criterion: "On the same physical iPhone, record elapsed time, memory, temperature/thermal state, and energy with suitable instrumentation under controlled baseline and separate stress conditions.", checkpoint: "Physical iPhone acceptance pending" },
      { title: "MathCore", description: "Independent mathematical verification", criterion: "Compare proposed calculations with a separate deterministic reference over fixed valid, boundary, and invalid fixtures; retain mismatches.", checkpoint: "Independent verifier design proposed" },
      { title: "Language representation and architecture", description: "Strict UTF-8 interface; compare representation and architecture hypotheses", criterion: "Keep strict UTF-8 as the input/output interface constraint, not an internal tokenizer decision. On matched data, splits, seeds, and compute budgets, compare the BPE baseline, direct-byte baseline, Byte Latent Transformer (BLT) dynamic byte patches as a research candidate, and possible original G4LO-informed hybrid approaches. Measure memory, timing, training cost, held-out multilingual accuracy, and quantization compatibility.", checkpoint: "Architecture is a hypothesis, not doctrine. BLT and G4LO-informed hybrids are proposed only; neither is implemented or proven." },
      { title: "Safety", description: "Hallucinations, false premises, and uncertainty", criterion: "Use a frozen set of answerable, unanswerable, and false-premise prompts; score unsupported claims, abstention, and uncertainty against an explicit rubric.", checkpoint: "Safety evaluation not run" },
      { title: "Human experience", description: "Accessibility, offline use, and usability", criterion: "Run a documented keyboard, screen-reader, narrow-screen, and network-disabled task protocol; record barriers and observed completion without inferring device-wide acceptance.", checkpoint: "Physical accessibility review pending" },
    ],
  },
  "en-GB": {
    eyebrow: "Research plan / 01—07",
    heading: "Seven rounds. Evidence before claims.",
    intro: "A proposed research and testing sequence for an inspectable, resource-aware system. Each round stays open until its criteria, results, failures, and evidence can be reviewed.",
    navLabel: "Roadmap navigation",
    roundsLabel: "Seven proposed rounds",
    proposed: "PROPOSED",
    notRun: "NOT RUN",
    criteria: "Reproducible test criteria",
    result: "Measured result",
    failure: "Failure record",
    evidence: "Evidence",
    checkpoint: "Checkpoint",
    pending: "Pending — no run recorded",
    evidenceStatus: "No linked evidence yet",
    governanceHeading: "Intended governance doctrine",
    governanceNote: "These are intended roles in the governance doctrine, not proof that a complete Archon agent or integrated authorisation system is implemented.",
    probability: "Probability proposes",
    mathCore: "MathCore validates",
    ledger: "Ledger remembers",
    human: "Human authorises",
    roles: "Role key",
    platform: "First physical reference: iPhone",
    platformNote: "Physical acceptance remains pending. No phone benchmark is implied by these proposed rounds.",
    batteryTitle: "Battery measurement boundary",
    baseline: "Controlled baseline",
    stress: "Battery stress",
    notMeasured: "Neither is currently measured. Battery percentage is not an energy measurement.",
    historical: "Historical evidence · 4 December",
    fileSizes: "F32 384,120 bytes · experimental INT8 108,472 bytes",
    fileReduction: "File reduction: 71.8%",
    rawCompletions: "19/20 identical raw completions",
    notAccuracy: "Output agreement only; explicitly not accuracy.",
    utf8Title: "Historical direct-byte synthetic count-pair result",
    utf8Detail: "Earlier task-specific direct-byte pilot, not an architecture decision: seeds 11 / 22 / 33 scored 5/10, 2/10, and 3/10 complete pairs.",
    utf8Target: "Predeclared target: 9/10",
    noTarget: "None met the target.",
    backToRounds: "Back to round list",
    rounds: [
      { title: "Runtime", description: "Reliable local inference", criterion: "Replay a frozen prompt set from explicitly selected local model files; record load, first-token, completion, and error outcomes on the same runtime.", checkpoint: "Runtime and prompt-set versions recorded" },
      { title: "Quantization", description: "Compression versus accuracy", criterion: "Compare F32 and experimental INT8 files on identical prompts and decoding settings; score against independent expected answers, separately from raw-output agreement.", checkpoint: "Both file formats and scoring procedure identified" },
      { title: "Device constraints", description: "Time, battery, memory, and heat", criterion: "On the same physical iPhone, record elapsed time, memory, temperature/thermal state, and energy with suitable instrumentation under controlled baseline and separate stress conditions.", checkpoint: "Physical iPhone acceptance pending" },
      { title: "MathCore", description: "Independent mathematical verification", criterion: "Compare proposed calculations with a separate deterministic reference over fixed valid, boundary, and invalid fixtures; retain mismatches.", checkpoint: "Independent verifier design proposed" },
      { title: "Language representation and architecture", description: "Strict UTF-8 interface; compare representation and architecture hypotheses", criterion: "Keep strict UTF-8 as the input/output interface constraint, not an internal tokenizer decision. On matched data, splits, seeds, and compute budgets, compare the BPE baseline, direct-byte baseline, Byte Latent Transformer (BLT) dynamic byte patches as a research candidate, and possible original G4LO-informed hybrid approaches. Measure memory, timing, training cost, held-out multilingual accuracy, and quantization compatibility.", checkpoint: "Architecture is a hypothesis, not doctrine. BLT and G4LO-informed hybrids are proposed only; neither is implemented or proven." },
      { title: "Safety", description: "Hallucinations, false premises, and uncertainty", criterion: "Use a frozen set of answerable, unanswerable, and false-premise prompts; score unsupported claims, abstention, and uncertainty against an explicit rubric.", checkpoint: "Safety evaluation not run" },
      { title: "Human experience", description: "Accessibility, offline use, and usability", criterion: "Run a documented keyboard, screen-reader, narrow-screen, and network-disabled task protocol; record barriers and observed completion without inferring device-wide acceptance.", checkpoint: "Physical accessibility review pending" },
    ],
  },
  es: {
    eyebrow: "Plan de investigación / 01—07",
    heading: "Siete rondas. Primero, la evidencia.",
    intro: "Secuencia propuesta de investigación y pruebas para un sistema inspeccionable y consciente de sus recursos. Cada ronda sigue abierta hasta poder revisar criterios, resultados, fallos y pruebas.",
    navLabel: "Navegación de la hoja de ruta",
    roundsLabel: "Siete rondas propuestas",
    proposed: "PROPUESTA",
    notRun: "NO EJECUTADA",
    criteria: "Criterios reproducibles de prueba",
    result: "Resultado medido",
    failure: "Registro de fallos",
    evidence: "Evidencia",
    checkpoint: "Punto de control",
    pending: "Pendiente — no hay ejecución registrada",
    evidenceStatus: "Aún no hay evidencia enlazada",
    governanceHeading: "Doctrina de gobernanza prevista",
    governanceNote: "Son funciones previstas en la doctrina de gobernanza, no una prueba de que exista un agente Archon completo o un sistema de autorización integrado.",
    probability: "Probability propone",
    mathCore: "MathCore valida",
    ledger: "Ledger conserva",
    human: "La persona autoriza",
    roles: "Funciones",
    platform: "Primera plataforma física de referencia: iPhone",
    platformNote: "La aceptación física sigue pendiente. Estas rondas propuestas no implican pruebas en teléfono.",
    batteryTitle: "Límite de medición de batería",
    baseline: "Línea base controlada",
    stress: "Estrés de batería",
    notMeasured: "Ninguno se mide actualmente. El porcentaje de batería no mide energía.",
    historical: "Evidencia histórica · 4 de diciembre",
    fileSizes: "F32 384,120 bytes · INT8 experimental 108,472 bytes",
    fileReduction: "Reducción del archivo: 71.8%",
    rawCompletions: "19/20 respuestas sin procesar idénticas",
    notAccuracy: "Solo coincidencia de salidas; explícitamente, no es precisión.",
    utf8Title: "Resultado histórico de la prueba sintética de conteo con bytes directos",
    utf8Detail: "Experimento anterior y acotado con bytes directos, no una decisión de arquitectura: las semillas 11 / 22 / 33 obtuvieron 5/10, 2/10 y 3/10 pares completos.",
    utf8Target: "Objetivo declarado: 9/10",
    noTarget: "Ninguna alcanzó el objetivo.",
    backToRounds: "Volver a la lista de rondas",
    rounds: [
      { title: "Runtime", description: "Inferencia local fiable", criterion: "Repetir un conjunto fijo de solicitudes con archivos locales seleccionados explícitamente; registrar carga, primer token, finalización y errores en el mismo entorno.", checkpoint: "Versiones del entorno y del conjunto registradas" },
      { title: "Cuantización", description: "Compresión frente a precisión", criterion: "Comparar archivos F32 e INT8 experimental con las mismas solicitudes y ajustes; puntuar con respuestas esperadas independientes, por separado de la coincidencia textual.", checkpoint: "Formatos y método de puntuación identificados" },
      { title: "Límites del dispositivo", description: "Tiempo, batería, memoria y calor", criterion: "En el mismo iPhone físico, registrar tiempo, memoria, estado térmico y energía con instrumentación adecuada, tanto en una línea base controlada como bajo estrés por separado.", checkpoint: "Aceptación en iPhone físico pendiente" },
      { title: "MathCore", description: "Verificación matemática independiente", criterion: "Comparar los cálculos propuestos con una referencia determinista independiente en casos fijos válidos, límite e inválidos; conservar las discrepancias.", checkpoint: "Diseño del verificador independiente propuesto" },
      { title: "Representación y arquitectura del lenguaje", description: "UTF-8 estricto en la interfaz; comparar hipótesis de representación y arquitectura", criterion: "Mantener UTF-8 estricto como requisito de entrada y salida, no como decisión de tokenizador interno. Con datos, particiones, semillas y presupuestos de cálculo equiparados, comparar la base BPE, la base de bytes directos, los parches dinámicos de bytes de BLT como candidato de investigación y posibles híbridos originales inspirados en G4LO. Medir memoria, tiempos, coste de entrenamiento, precisión multilingüe en datos reservados y compatibilidad con cuantización.", checkpoint: "La arquitectura es una hipótesis, no una doctrina. BLT y los híbridos inspirados en G4LO son propuestas; ninguno está implementado ni demostrado." },
      { title: "Seguridad", description: "Alucinaciones, premisas falsas e incertidumbre", criterion: "Usar solicitudes fijas respondibles, no respondibles y con premisas falsas; puntuar afirmaciones sin respaldo, abstención e incertidumbre con una rúbrica explícita.", checkpoint: "Evaluación de seguridad no ejecutada" },
      { title: "Experiencia humana", description: "Accesibilidad, uso sin conexión y facilidad de uso", criterion: "Seguir un protocolo documentado de teclado, lector de pantalla, pantalla estrecha y red desactivada; registrar obstáculos y tareas observadas sin inferir aceptación general del dispositivo.", checkpoint: "Revisión de accesibilidad física pendiente" },
    ],
  },
  fr: {
    eyebrow: "Plan de recherche / 01—07",
    heading: "Sept étapes. Les preuves avant les affirmations.",
    intro: "Séquence de recherche et de tests proposée pour un système inspectable et économe en ressources. Chaque étape reste ouverte jusqu’à l’examen de ses critères, résultats, échecs et preuves.",
    navLabel: "Navigation de la feuille de route",
    roundsLabel: "Sept étapes proposées",
    proposed: "PROPOSÉ",
    notRun: "NON EXÉCUTÉ",
    criteria: "Critères de test reproductibles",
    result: "Résultat mesuré",
    failure: "Registre des échecs",
    evidence: "Preuve",
    checkpoint: "Point de contrôle",
    pending: "En attente — aucun essai enregistré",
    evidenceStatus: "Aucune preuve liée pour l’instant",
    governanceHeading: "Doctrine de gouvernance prévue",
    governanceNote: "Il s’agit de rôles prévus dans la doctrine de gouvernance, et non d’une preuve qu’un agent Archon complet ou un système d’autorisation intégré existe.",
    probability: "Probability propose",
    mathCore: "MathCore valide",
    ledger: "Ledger conserve",
    human: "La personne autorise",
    roles: "Rôles",
    platform: "Première plateforme physique de référence : iPhone",
    platformNote: "L’acceptation physique reste en attente. Ces étapes proposées ne signifient pas qu’un test sur téléphone a eu lieu.",
    batteryTitle: "Limites de mesure de la batterie",
    baseline: "Référence contrôlée",
    stress: "Stress batterie",
    notMeasured: "Aucune des deux n’est actuellement mesurée. Le pourcentage de batterie ne mesure pas l’énergie.",
    historical: "Preuve historique · 4 décembre",
    fileSizes: "F32 384,120 octets · INT8 expérimental 108,472 octets",
    fileReduction: "Réduction du fichier : 71.8%",
    rawCompletions: "19/20 sorties brutes identiques",
    notAccuracy: "Accord des sorties uniquement ; ce n’est explicitement pas une mesure d’exactitude.",
    utf8Title: "Résultat historique du test synthétique de comptage par octets directs",
    utf8Detail: "Ancien essai ciblé en octets directs, et non décision d’architecture : les graines 11 / 22 / 33 ont obtenu 5/10, 2/10 et 3/10 paires complètes.",
    utf8Target: "Objectif préétabli : 9/10",
    noTarget: "Aucune n’a atteint l’objectif.",
    backToRounds: "Retour à la liste des étapes",
    rounds: [
      { title: "Runtime", description: "Inférence locale fiable", criterion: "Rejouer un ensemble figé de requêtes à partir de fichiers locaux explicitement choisis ; consigner chargement, premier jeton, fin et erreurs dans le même environnement.", checkpoint: "Versions du runtime et des requêtes consignées" },
      { title: "Quantification", description: "Compression face à l’exactitude", criterion: "Comparer les fichiers F32 et INT8 expérimental avec des requêtes et réglages identiques ; noter les réponses attendues indépendantes, séparément de l’accord des sorties brutes.", checkpoint: "Formats et méthode de notation identifiés" },
      { title: "Contraintes de l’appareil", description: "Temps, batterie, mémoire et chaleur", criterion: "Sur le même iPhone physique, consigner durée, mémoire, état thermique et énergie avec une instrumentation adaptée, en référence contrôlée et en stress séparé.", checkpoint: "Acceptation sur iPhone physique en attente" },
      { title: "MathCore", description: "Vérification mathématique indépendante", criterion: "Comparer les calculs proposés à une référence déterministe distincte sur des cas fixes valides, limites et invalides ; conserver les écarts.", checkpoint: "Conception du vérificateur indépendant proposée" },
      { title: "Représentation et architecture du langage", description: "UTF-8 strict à l’interface ; comparer des hypothèses de représentation et d’architecture", criterion: "Conserver UTF-8 strict comme contrainte d’entrée et de sortie, pas comme choix de tokenizer interne. À données, partitions, graines et budgets de calcul appariés, comparer la référence BPE, la référence en octets directs, les patches dynamiques en octets de BLT comme piste de recherche et de possibles hybrides originaux inspirés de G4LO. Mesurer mémoire, durée, coût d’entraînement, exactitude multilingue sur données réservées et compatibilité avec la quantification.", checkpoint: "L’architecture est une hypothèse, pas une doctrine. BLT et les hybrides inspirés de G4LO sont proposés ; aucun n’est implémenté ni démontré." },
      { title: "Sécurité", description: "Hallucinations, prémisses fausses et incertitude", criterion: "Utiliser des requêtes figées auxquelles répondre, sans réponse ou à prémisse fausse ; noter affirmations non étayées, abstention et incertitude selon une grille explicite.", checkpoint: "Évaluation de sécurité non exécutée" },
      { title: "Expérience humaine", description: "Accessibilité, hors ligne et facilité d’usage", criterion: "Suivre un protocole documenté au clavier, avec lecteur d’écran, écran étroit et réseau désactivé ; consigner obstacles et tâches observées sans conclure à une acceptation générale.", checkpoint: "Examen de l’accessibilité physique en attente" },
    ],
  },
  ja: {
    eyebrow: "研究計画 / 01—07",
    heading: "7つのラウンド。主張より証拠を。",
    intro: "検証可能で資源を意識したシステムに向けた、研究・テストの提案順序です。基準、結果、失敗、証拠を確認できるまでは各ラウンドを未完了として扱います。",
    navLabel: "ロードマップのナビゲーション",
    roundsLabel: "提案された7ラウンド",
    proposed: "提案",
    notRun: "未実施",
    criteria: "再現可能なテスト基準",
    result: "測定結果",
    failure: "失敗記録",
    evidence: "証拠",
    checkpoint: "チェックポイント",
    pending: "保留 — 実行記録なし",
    evidenceStatus: "リンクされた証拠はまだありません",
    governanceHeading: "意図されたガバナンス原則",
    governanceNote: "これはガバナンス原則における想定役割であり、Archon全体のエージェントや統合された認可システムが実装済みである証拠ではありません。",
    probability: "Probability が提案",
    mathCore: "MathCore が検証",
    ledger: "Ledger が記録",
    human: "人が承認",
    roles: "役割",
    platform: "最初の実機基準プラットフォーム：iPhone",
    platformNote: "実機での受け入れ確認は保留中です。提案されたラウンドはスマートフォン試験の実施を意味しません。",
    batteryTitle: "バッテリー測定の範囲",
    baseline: "統制されたベースライン",
    stress: "バッテリーストレス",
    notMeasured: "どちらも現在は測定されていません。バッテリー残量の割合はエネルギー測定ではありません。",
    historical: "過去の証拠 · 12月4日",
    fileSizes: "F32 384,120 bytes · 実験的INT8 108,472 bytes",
    fileReduction: "ファイル削減率：71.8%",
    rawCompletions: "20件中19件で生出力が一致",
    notAccuracy: "出力一致のみであり、正確さを示すものではありません。",
    utf8Title: "直接バイト方式による合成カウントペア試験の過去結果",
    utf8Detail: "以前の限定的な直接バイト実験であり、アーキテクチャの決定ではありません。シード11 / 22 / 33の完全ペア得点は5/10、2/10、3/10でした。",
    utf8Target: "事前設定目標：9/10",
    noTarget: "目標を達成したシードはありません。",
    backToRounds: "ラウンド一覧へ戻る",
    rounds: [
      { title: "Runtime", description: "信頼できるローカル推論", criterion: "明示的に選んだローカルモデルファイルで固定プロンプト群を再実行し、同じランタイムでロード、初回トークン、完了、エラーを記録する。", checkpoint: "ランタイムとプロンプト群の版を記録" },
      { title: "Quantization", description: "圧縮と精度の比較", criterion: "同一プロンプトとデコード設定でF32と実験的INT8を比較し、生出力の一致とは別に独立した正解で採点する。", checkpoint: "両形式と採点手順を特定" },
      { title: "Device constraints", description: "時間、バッテリー、メモリ、熱", criterion: "同じ実機iPhoneで適切な計測器を使い、統制ベースラインと別個のストレス条件における時間、メモリ、温度・熱状態、エネルギーを記録する。", checkpoint: "実機iPhoneでの受け入れ確認は保留中" },
      { title: "MathCore", description: "独立した数学的検証", criterion: "固定した有効、境界、無効ケースで提案計算を別の決定論的参照値と比較し、不一致を保存する。", checkpoint: "独立検証器の設計を提案" },
      { title: "言語表現とアーキテクチャ", description: "UTF-8は入出力の制約。表現と構造の仮説を比較", criterion: "厳密なUTF-8を入出力の制約として扱い、内部トークナイザーの決定とは分ける。同じデータ、分割、乱数シード、計算予算で、BPE基準、直接バイト基準、研究候補としてのBLT動的バイトパッチ、G4LOに着想を得た独自ハイブリッド案を比較する。メモリ、処理時間、学習コスト、保留データでの多言語精度、量子化との互換性を測る。", checkpoint: "アーキテクチャは仮説であり、教義ではありません。BLTとG4LO着想のハイブリッドは提案段階で、実装も実証もされていません。" },
      { title: "Safety", description: "幻覚、誤った前提、不確実性", criterion: "回答可能、回答不能、誤った前提を含む固定プロンプトで、根拠のない主張、回答保留、不確実性を明示的な基準で採点する。", checkpoint: "安全性評価は未実施" },
      { title: "Human experience", description: "アクセシビリティ、オフライン利用、使いやすさ", criterion: "キーボード、スクリーンリーダー、小画面、ネットワーク無効の文書化された手順を実施し、端末全体の受け入れを推定せず障壁と観察結果を記録する。", checkpoint: "実機アクセシビリティレビューは保留中" },
    ],
  },
  ko: {
    eyebrow: "연구 계획 / 01—07",
    heading: "일곱 라운드. 주장보다 근거를 먼저.",
    intro: "점검 가능하고 자원 사용을 고려하는 시스템을 위한 연구 및 테스트 제안 순서입니다. 기준, 결과, 실패, 근거를 검토할 수 있을 때까지 각 라운드는 열린 상태로 남습니다.",
    navLabel: "로드맵 탐색",
    roundsLabel: "제안된 일곱 라운드",
    proposed: "제안됨",
    notRun: "미실행",
    criteria: "재현 가능한 테스트 기준",
    result: "측정 결과",
    failure: "실패 기록",
    evidence: "근거",
    checkpoint: "체크포인트",
    pending: "대기 중 — 실행 기록 없음",
    evidenceStatus: "아직 연결된 근거가 없습니다",
    governanceHeading: "의도된 거버넌스 원칙",
    governanceNote: "이는 거버넌스 원칙에서 의도한 역할이며, 완전한 Archon 에이전트나 통합된 승인 시스템이 구현되었다는 증거가 아닙니다.",
    probability: "Probability가 제안",
    mathCore: "MathCore가 검증",
    ledger: "Ledger가 기록",
    human: "사람이 승인",
    roles: "역할 안내",
    platform: "첫 번째 실제 기기 기준 플랫폼: iPhone",
    platformNote: "실제 기기 승인 검증은 대기 중입니다. 제안된 라운드가 휴대전화 테스트를 의미하지 않습니다.",
    batteryTitle: "배터리 측정 범위",
    baseline: "통제된 기준선",
    stress: "배터리 스트레스",
    notMeasured: "둘 다 현재 측정되지 않았습니다. 배터리 잔량 비율은 에너지 측정이 아닙니다.",
    historical: "과거 근거 · 12월 4일",
    fileSizes: "F32 384,120 bytes · 실험적 INT8 108,472 bytes",
    fileReduction: "파일 크기 감소: 71.8%",
    rawCompletions: "원시 출력 20건 중 19건 일치",
    notAccuracy: "출력 일치만을 뜻하며, 정확도가 아닙니다.",
    utf8Title: "직접 바이트 방식 합성 개수 쌍 테스트의 과거 결과",
    utf8Detail: "이전의 제한된 직접 바이트 실험이며 아키텍처 결정은 아닙니다. 시드 11 / 22 / 33은 완전한 쌍에서 5/10, 2/10, 3/10점을 기록했습니다.",
    utf8Target: "사전 설정 목표: 9/10",
    noTarget: "목표를 충족한 시드는 없습니다.",
    backToRounds: "라운드 목록으로 돌아가기",
    rounds: [
      { title: "Runtime", description: "신뢰할 수 있는 로컬 추론", criterion: "명시적으로 선택한 로컬 모델 파일로 고정 프롬프트 세트를 재실행하고 같은 런타임에서 로드, 첫 토큰, 완료, 오류를 기록합니다.", checkpoint: "런타임 및 프롬프트 세트 버전 기록" },
      { title: "Quantization", description: "압축과 정확도 비교", criterion: "동일한 프롬프트와 디코딩 설정에서 F32와 실험적 INT8 파일을 비교하고 원시 출력 일치와 별도로 독립 정답으로 채점합니다.", checkpoint: "두 파일 형식과 채점 절차 확인" },
      { title: "Device constraints", description: "시간, 배터리, 메모리, 발열", criterion: "동일한 실제 iPhone에서 적절한 장비로 통제된 기준선과 별도의 스트레스 조건에서 시간, 메모리, 온도·열 상태, 에너지를 기록합니다.", checkpoint: "실제 iPhone 승인 검증 대기 중" },
      { title: "MathCore", description: "독립적인 수학 검증", criterion: "고정된 유효·경계·무효 사례에서 제안된 계산을 별도의 결정론적 기준과 비교하고 불일치를 보존합니다.", checkpoint: "독립 검증기 설계 제안" },
      { title: "언어 표현과 아키텍처", description: "UTF-8은 인터페이스 제약이며 표현과 구조 가설을 비교", criterion: "엄격한 UTF-8을 입출력 인터페이스 제약으로 유지하고 내부 토크나이저 결정과 구분합니다. 데이터, 분할, 시드, 계산 예산을 맞춰 BPE 기준선, 직접 바이트 기준선, 연구 후보인 BLT 동적 바이트 패치, G4LO에서 영감을 얻은 독자적 하이브리드 가능성을 비교합니다. 메모리, 시간, 학습 비용, 홀드아웃 다국어 정확도, 양자화 호환성을 측정합니다.", checkpoint: "아키텍처는 가설이지 교리가 아닙니다. BLT와 G4LO 기반 하이브리드는 제안일 뿐, 구현되거나 입증되지 않았습니다." },
      { title: "Safety", description: "환각, 잘못된 전제, 불확실성", criterion: "답변 가능·불가능·잘못된 전제의 고정 프롬프트를 사용하고 근거 없는 주장, 답변 유보, 불확실성을 명시된 기준으로 평가합니다.", checkpoint: "안전성 평가는 미실행" },
      { title: "Human experience", description: "접근성, 오프라인 사용, 사용성", criterion: "키보드, 스크린 리더, 좁은 화면, 네트워크 차단 작업 절차를 문서화해 수행하고 기기 전반의 승인을 추론하지 않고 장벽과 관찰 결과를 기록합니다.", checkpoint: "실제 기기 접근성 검토 대기 중" },
    ],
  },
  uk: {
    eyebrow: "План досліджень / 01—07",
    heading: "Сім раундів. Спершу докази, потім твердження.",
    intro: "Запропонована послідовність досліджень і тестів для перевірюваної системи, що зважає на ресурси. Раунд залишається відкритим, доки можна переглянути критерії, результати, помилки й докази.",
    navLabel: "Навігація дорожньою картою",
    roundsLabel: "Сім запропонованих раундів",
    proposed: "ЗАПРОПОНОВАНО",
    notRun: "НЕ ЗАПУЩЕНО",
    criteria: "Відтворювані критерії тесту",
    result: "Виміряний результат",
    failure: "Запис помилок",
    evidence: "Докази",
    checkpoint: "Контрольна точка",
    pending: "Очікується — запуск не зафіксовано",
    evidenceStatus: "Посилань на докази ще немає",
    governanceHeading: "Передбачена доктрина управління",
    governanceNote: "Це передбачені ролі в доктрині управління, а не доказ реалізації повного агента Archon чи інтегрованої системи авторизації.",
    probability: "Probability пропонує",
    mathCore: "MathCore перевіряє",
    ledger: "Ledger зберігає",
    human: "Людина авторизує",
    roles: "Ролі",
    platform: "Перша фізична еталонна платформа: iPhone",
    platformNote: "Фізичне приймання ще очікується. Запропоновані раунди не означають, що тест на телефоні вже відбувся.",
    batteryTitle: "Межі вимірювання батареї",
    baseline: "Контрольований базовий рівень",
    stress: "Стрес батареї",
    notMeasured: "Наразі не виміряно ні те, ні інше. Відсоток заряду не є виміром енергії.",
    historical: "Історичні докази · 4 грудня",
    fileSizes: "F32 384,120 байтів · експериментальний INT8 108,472 байтів",
    fileReduction: "Зменшення файлу: 71.8%",
    rawCompletions: "19/20 сирих відповідей однакові",
    notAccuracy: "Лише збіг виходів; це не показник точності.",
    utf8Title: "Історичний результат синтетичного тесту підрахунку на прямих байтах",
    utf8Detail: "Попередній вузький експеримент із прямими байтами, а не рішення щодо архітектури: для seed 11 / 22 / 33 оцінки повних пар становили 5/10, 2/10 і 3/10.",
    utf8Target: "Заздалегідь визначена ціль: 9/10",
    noTarget: "Жоден результат не досяг цілі.",
    backToRounds: "Назад до списку раундів",
    rounds: [
      { title: "Runtime", description: "Надійний локальний висновок", criterion: "Повторити фіксований набір запитів з явно вибраних локальних файлів моделі; зафіксувати завантаження, перший токен, завершення й помилки в тому самому середовищі.", checkpoint: "Зафіксовано версії середовища й набору запитів" },
      { title: "Quantization", description: "Стиснення проти точності", criterion: "Порівняти файли F32 та експериментального INT8 на однакових запитах і налаштуваннях декодування; оцінювати за незалежними очікуваними відповідями окремо від збігу сирих виходів.", checkpoint: "Визначено формати файлів і процедуру оцінювання" },
      { title: "Device constraints", description: "Час, батарея, пам’ять і нагрівання", criterion: "На тому самому фізичному iPhone відповідними приладами виміряти час, пам’ять, температуру/тепловий стан та енергію за контрольованого базового режиму й окремого стресового режиму.", checkpoint: "Фізичне приймання iPhone очікується" },
      { title: "MathCore", description: "Незалежна математична перевірка", criterion: "Порівняти запропоновані обчислення з окремим детермінованим еталоном на фіксованих коректних, граничних і некоректних прикладах; зберегти розбіжності.", checkpoint: "Запропоновано дизайн незалежного перевіряльника" },
      { title: "Мовне представлення й архітектура", description: "Суворий UTF-8 на межі вводу/виводу; порівняння гіпотез", criterion: "Зберігати суворий UTF-8 як обмеження інтерфейсу вводу/виводу, а не як рішення щодо внутрішнього токенізатора. За однакових даних, розбиття, seed і бюджету обчислень порівняти базову BPE-модель, базову модель на прямих байтах, динамічні байтові патчі BLT як дослідницький кандидат і можливі оригінальні гібриди, натхненні G4LO. Виміряти пам’ять, час, вартість навчання, багатомовну точність на відкладених даних і сумісність із квантуванням.", checkpoint: "Архітектура — гіпотеза, а не доктрина. BLT і гібриди, натхненні G4LO, лише запропоновані; їх не реалізовано й не доведено." },
      { title: "Safety", description: "Галюцинації, хибні передумови й невизначеність", criterion: "Використати фіксовані запити з відповіддю, без відповіді та хибною передумовою; оцінити непідтверджені твердження, утримання від відповіді й невизначеність за явною шкалою.", checkpoint: "Оцінювання безпеки не запускалося" },
      { title: "Human experience", description: "Доступність, офлайн і зручність", criterion: "Виконати задокументований протокол із клавіатурою, екранним читачем, вузьким екраном і вимкненою мережею; записати перешкоди й спостереження без висновку про загальне приймання пристрою.", checkpoint: "Перевірка доступності на фізичному пристрої очікується" },
    ],
  },
};

function GovernanceTriangle({ text }: { text: ResearchCopy }) {
  return (
    <div className="rr-governance">
      <div className="rr-triangle-wrap">
        <svg
          className="rr-triangle"
          viewBox="0 0 240 178"
          role="img"
          aria-labelledby="rr-triangle-title rr-triangle-desc"
        >
          <title id="rr-triangle-title">{text.roles}</title>
          <desc id="rr-triangle-desc">{`${text.probability}; ${text.mathCore}; ${text.ledger}; ${text.human}.`}</desc>
          <path d="M120 18 222 156H18L120 18Z" fill="none" stroke="currentColor" strokeWidth="2" />
          <path d="M120 18v46M18 156l40-54m164 54-40-54" fill="none" stroke="currentColor" strokeWidth="1.5" strokeDasharray="4 5" />
          <circle cx="120" cy="18" r="5" fill="currentColor" />
          <circle cx="18" cy="156" r="5" fill="currentColor" />
          <circle cx="222" cy="156" r="5" fill="currentColor" />
          <circle cx="120" cy="105" r="5" fill="currentColor" />
        </svg>
        <span className="rr-triangle-label rr-triangle-top">{text.probability}</span>
        <span className="rr-triangle-label rr-triangle-left">{text.mathCore}</span>
        <span className="rr-triangle-label rr-triangle-right">{text.ledger}</span>
        <span className="rr-triangle-label rr-triangle-bottom">{text.human}</span>
      </div>
      <ul className="rr-role-equivalent" aria-label={text.roles}>
        {[text.probability, text.mathCore, text.ledger, text.human].map((role) => <li key={role}>{role}</li>)}
      </ul>
    </div>
  );
}

export function ResearchRounds({ language }: { language: SiteLanguage }) {
  const text = copy[language];

  return (
    <section
      id="research-testing"
      lang={language}
      className="research-rounds"
      aria-labelledby="research-rounds-title"
      data-testid="research-testing-section"
      tabIndex={-1}
    >
      <header className="rr-header">
        <p className="rr-eyebrow">{text.eyebrow}</p>
        <h2 id="research-rounds-title">{text.heading}</h2>
        <p className="rr-intro">{text.intro}</p>
      </header>

      <nav className="rr-nav" aria-label={text.navLabel}>
        {text.rounds.map((round, index) => (
          <a key={round.title} href={`#research-round-${index + 1}`} aria-label={`${String(index + 1).padStart(2, "0")} ${round.title}`} data-testid={`link-research-round-${index + 1}`}>
            <span>{String(index + 1).padStart(2, "0")}</span>
            <span>{round.title}</span>
          </a>
        ))}
      </nav>

      <div className="rr-governance-panel" aria-labelledby="rr-governance-heading">
        <div className="rr-governance-copy">
          <h3 id="rr-governance-heading">{text.governanceHeading}</h3>
          <p>{text.governanceNote}</p>
          <GovernanceTriangle text={text} />
        </div>
        <div className="rr-platform-note">
          <strong>{text.platform}</strong>
          <p>{text.platformNote}</p>
        </div>
      </div>

      <div className="rr-battery-note">
        <h3>{text.batteryTitle}</h3>
        <div className="rr-battery-pair">
          <span>{text.baseline}</span>
          <span>{text.stress}</span>
        </div>
        <p>{text.notMeasured}</p>
      </div>

      <div className="rr-section-heading">
        <h3>{text.roundsLabel}</h3>
        <span aria-hidden="true">07</span>
      </div>
      <ol className="rr-list" aria-label={text.roundsLabel}>
        {text.rounds.map((round, index) => {
          const number = String(index + 1).padStart(2, "0");
          return (
            <li className="rr-card" id={`research-round-${index + 1}`} key={round.title} tabIndex={-1} data-testid={`research-round-${index + 1}`}>
              <div className="rr-card-heading">
                <span className="rr-number">{number}</span>
                <div className="rr-title-copy">
                  <h4>{round.title}</h4>
                  <p>{round.description}</p>
                </div>
                <div className="rr-status" aria-label={`${text.proposed} / ${text.notRun}`}>
                  <span>{text.proposed}</span>
                  <span>{text.notRun}</span>
                </div>
              </div>
              <dl className="rr-fields">
                <div className="rr-field rr-criterion">
                  <dt>{text.criteria}</dt>
                  <dd>{round.criterion}</dd>
                </div>
                <div className="rr-field">
                  <dt>{text.result}</dt>
                  <dd>{text.pending}</dd>
                </div>
                <div className="rr-field">
                  <dt>{text.failure}</dt>
                  <dd>{text.pending}</dd>
                </div>
                <div className="rr-field">
                  <dt>{text.evidence}</dt>
                  <dd>{text.evidenceStatus}</dd>
                </div>
                <div className="rr-field">
                  <dt>{text.checkpoint}</dt>
                  <dd>{round.checkpoint}</dd>
                </div>
              </dl>
              <a className="rr-back-link" href="#research-rounds-title" data-testid={`link-back-to-research-rounds-${index + 1}`}>{text.backToRounds}</a>
            </li>
          );
        })}
      </ol>

      <aside className="rr-history" aria-labelledby="rr-history-heading">
        <p className="rr-eyebrow">{text.historical}</p>
        <h3 id="rr-history-heading">{text.fileReduction}</h3>
        <p>{text.fileSizes}</p>
        <p className="rr-history-result">{text.rawCompletions}</p>
        <p>{text.notAccuracy}</p>
        <div className="rr-utf8">
          <h4>{text.utf8Title}</h4>
          <p>{text.utf8Detail}</p>
          <p><strong>{text.utf8Target}</strong> — {text.noTarget}</p>
        </div>
      </aside>

      <section
        id="backpropagation-roadmap"
        className="rr-backprop-roadmap"
        lang="en"
        aria-labelledby="backpropagation-roadmap-title"
        tabIndex={-1}
      >
        <div className="rr-section-heading">
          <h3 id="backpropagation-roadmap-title">Backpropagation research · seven stages</h3>
          <span aria-hidden="true">01—07</span>
        </div>
        <p className="rr-backprop-intro">
          This is a separate proposed learning roadmap, not a claim that model
          training or all seven stages are complete. Stage 01 is a bounded
          scalar software fixture; the six later stages remain open unless
          evidence is recorded here.
        </p>
        <ol className="rr-list" aria-label="Seven Backpropagation research stages">
          {backpropStages.map((stage, index) => {
            const number = String(index + 1).padStart(2, "0");
            return (
              <li className="rr-card" id={`backprop-stage-${number}`} key={stage.title} tabIndex={-1}>
                <div className="rr-card-heading">
                  <span className="rr-number">{number}</span>
                  <div className="rr-title-copy"><h4>{stage.title}</h4></div>
                  <div className="rr-status"><span>{stage.status}</span></div>
                </div>
                <dl className="rr-fields">
                  <div className="rr-field rr-criterion"><dt>Reproducible test criteria</dt><dd>{stage.criterion}</dd></div>
                  <div className="rr-field"><dt>Result</dt><dd>{stage.result}</dd></div>
                  <div className="rr-field"><dt>Failure record</dt><dd>{stage.failure}</dd></div>
                  <div className="rr-field"><dt>Evidence</dt><dd>{stage.evidence}</dd></div>
                  <div className="rr-field"><dt>Checkpoint</dt><dd>{stage.checkpoint}</dd></div>
                </dl>
              </li>
            );
          })}
        </ol>
        <a className="rr-back-link" href="/labs/#backpropagation-lab">
          Open Backpropagation Lab V0.1
        </a>
      </section>
    </section>
  );
}
