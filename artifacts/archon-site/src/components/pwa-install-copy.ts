import type { SiteLanguage } from "./accessibility-settings";
import type { OfflineShellReadiness } from "@/hooks/use-offline-shell-readiness";

type PwaInstallCopy = {
  title: string;
  intro: string;
  steps: [string, string, string, string, string];
  appStatus: string;
  appStates: Record<OfflineShellReadiness, string>;
  modelStatus: string;
  modelNotLoaded: string;
  modelLoaded: string;
  modelFilesNote: string;
  geometryTitle: string;
  geometryNote: string;
};

export const pwaInstallCopy: Record<SiteLanguage, PwaInstallCopy> = {
  "en-US": {
    title: "Install Archon on your iPhone",
    intro: "The Home Screen setup is one-time. Save the two public model files separately; the app does not bundle or cache model weights.",
    steps: [
      "Open this HTTPS preview in Safari.",
      "Tap Share, choose Add to Home Screen, then Add. If Safari shows Open as Web App, turn it on.",
      "Open the new Archon icon once while online. Wait for the app status below to say the app files are ready for offline launch.",
      "While online, download the F32 reference and experimental 8-bit file and confirm both are saved in Files.",
      "For an offline comparison, open the Home Screen app, select both files from Files, load and verify them, then tap Compare model outputs. Nothing runs automatically.",
    ],
    appStatus: "App files:",
    appStates: {
      checking: "Checking the offline app files…",
      development: "This development server cannot cache an offline app. Open the built HTTPS preview instead.",
      unsupported: "This browser does not support an offline app shell.",
      preparing: "Caching app files. Keep the page open until it reports ready.",
      ready: "Ready for offline launch. Model files are separate.",
      error: "App files could not be cached; this page still needs internet.",
    },
    modelStatus: "Model files:",
    modelNotLoaded: "Not verified in this session. Save both downloads to Files, then select and load them here.",
    modelLoaded: "Both files passed their checks and are loaded for this session. Select them again after each relaunch.",
    modelFilesNote: "This page cannot see whether the files were saved in Files. It verifies them only after you select them; they stay in memory and are never cached with the app.",
    geometryTitle: "Independent geometry result",
    geometryNote: "This calculator result is separate from both model outputs. Compare the raw text with it; neither model verifies the geometry, and the full G4LO formula remains unresolved.",
  },
  "en-GB": {
    title: "Install Archon on your iPhone",
    intro: "The Home Screen setup is one-time. Save the two public model files separately; the app does not bundle or cache model weights.",
    steps: [
      "Open this HTTPS preview in Safari.",
      "Tap Share, choose Add to Home Screen, then Add. If Safari shows Open as Web App, turn it on.",
      "Open the new Archon icon once while online. Wait for the app status below to say the app files are ready for offline launch.",
      "While online, download the F32 reference and experimental 8-bit file and confirm both are saved in Files.",
      "For an offline comparison, open the Home Screen app, select both files from Files, load and verify them, then tap Compare model outputs. Nothing runs automatically.",
    ],
    appStatus: "App files:",
    appStates: {
      checking: "Checking the offline app files…",
      development: "This development server cannot cache an offline app. Open the built HTTPS preview instead.",
      unsupported: "This browser does not support an offline app shell.",
      preparing: "Caching app files. Keep the page open until it reports ready.",
      ready: "Ready for offline launch. Model files are separate.",
      error: "App files could not be cached; this page still needs internet.",
    },
    modelStatus: "Model files:",
    modelNotLoaded: "Not verified in this session. Save both downloads to Files, then select and load them here.",
    modelLoaded: "Both files passed their checks and are loaded for this session. Select them again after each relaunch.",
    modelFilesNote: "This page cannot see whether the files were saved in Files. It verifies them only after you select them; they stay in memory and are never cached with the app.",
    geometryTitle: "Independent geometry result",
    geometryNote: "This calculator result is separate from both model outputs. Compare the raw text with it; neither model verifies the geometry, and the full G4LO formula remains unresolved.",
  },
  es: {
    title: "Instala Archon en tu iPhone",
    intro: "La instalación en la pantalla de inicio se hace una sola vez. Guarda los dos archivos públicos del modelo por separado; la app no incluye ni almacena los pesos.",
    steps: [
      "Abre esta vista previa HTTPS en Safari.",
      "Pulsa Compartir, elige Añadir a pantalla de inicio y pulsa Añadir. Si aparece Abrir como app web, actívalo.",
      "Abre una vez el nuevo icono de Archon mientras tienes conexión. Espera a que el estado indique que los archivos de la app están listos para abrirse sin conexión.",
      "Con conexión, descarga la referencia F32 y el archivo experimental de 8 bits y confirma que ambos estén guardados en Archivos.",
      "Para comparar sin conexión, abre la app desde la pantalla de inicio, selecciona ambos archivos en Archivos, cárgalos y verifícalos; después pulsa Compare model outputs. Nada se ejecuta automáticamente.",
    ],
    appStatus: "Archivos de la app:",
    appStates: {
      checking: "Comprobando los archivos de la app…",
      development: "Este servidor de desarrollo no puede guardar la app para usarla sin conexión. Abre la vista previa HTTPS compilada.",
      unsupported: "Este navegador no admite una app sin conexión.",
      preparing: "Guardando los archivos de la app. Mantén la página abierta hasta que indique que está lista.",
      ready: "Lista para abrirse sin conexión. Los archivos del modelo van aparte.",
      error: "No se pudieron guardar los archivos de la app; esta página aún necesita internet.",
    },
    modelStatus: "Archivos del modelo:",
    modelNotLoaded: "Aún no se han verificado en esta sesión. Guarda ambas descargas en Archivos y selecciónalas y cárgalas aquí.",
    modelLoaded: "Ambos archivos superaron las comprobaciones y están cargados en esta sesión. Vuelve a seleccionarlos después de cada apertura.",
    modelFilesNote: "La página no puede comprobar si guardaste los archivos en Archivos. Solo los verifica cuando los seleccionas; quedan en memoria y nunca se guardan en la caché de la app.",
    geometryTitle: "Resultado geométrico independiente",
    geometryNote: "Este cálculo es independiente de las dos salidas del modelo. Compara con él el texto sin procesar; ninguno de los modelos verifica la geometría y la fórmula G4LO completa sigue sin resolverse.",
  },
  fr: {
    title: "Installer Archon sur votre iPhone",
    intro: "L’ajout à l’écran d’accueil ne se fait qu’une fois. Enregistrez séparément les deux fichiers publics du modèle ; l’application ne contient ni ne met en cache les poids.",
    steps: [
      "Ouvrez cet aperçu HTTPS dans Safari.",
      "Touchez Partager, choisissez Sur l’écran d’accueil, puis Ajouter. Si l’option Ouvrir comme app web apparaît, activez-la.",
      "Ouvrez une fois la nouvelle icône Archon en ligne. Attendez que l’état indique que les fichiers de l’application sont prêts à être lancés hors ligne.",
      "En ligne, téléchargez la référence F32 et le fichier expérimental 8 bits, puis vérifiez qu’ils sont enregistrés dans Fichiers.",
      "Pour comparer hors ligne, ouvrez l’application depuis l’écran d’accueil, sélectionnez les deux fichiers dans Fichiers, chargez-les et vérifiez-les, puis touchez Compare model outputs. Rien ne s’exécute automatiquement.",
    ],
    appStatus: "Fichiers de l’application :",
    appStates: {
      checking: "Vérification des fichiers hors ligne…",
      development: "Ce serveur de développement ne peut pas mettre en cache l’application hors ligne. Ouvrez plutôt l’aperçu HTTPS compilé.",
      unsupported: "Ce navigateur ne prend pas en charge l’application hors ligne.",
      preparing: "Mise en cache des fichiers. Gardez la page ouverte jusqu’à l’état prêt.",
      ready: "Prête à être lancée hors ligne. Les fichiers du modèle sont séparés.",
      error: "Impossible de mettre les fichiers en cache ; cette page nécessite toujours Internet.",
    },
    modelStatus: "Fichiers du modèle :",
    modelNotLoaded: "Pas encore vérifiés pour cette session. Enregistrez les deux téléchargements dans Fichiers, puis sélectionnez-les et chargez-les ici.",
    modelLoaded: "Les deux fichiers ont réussi leurs vérifications et sont chargés pour cette session. Sélectionnez-les de nouveau après chaque ouverture.",
    modelFilesNote: "La page ne peut pas vérifier si les fichiers sont enregistrés dans Fichiers. Elle les vérifie après sélection ; ils restent en mémoire et ne sont jamais mis en cache avec l’application.",
    geometryTitle: "Résultat géométrique indépendant",
    geometryNote: "Ce calcul est séparé des deux sorties du modèle. Comparez le texte brut à ce résultat ; aucun modèle ne vérifie la géométrie et la formule G4LO complète reste indéfinie.",
  },
  ja: {
    title: "iPhone に Archon を追加",
    intro: "ホーム画面への追加は一度だけです。公開モデルの2ファイルは別に保存してください。アプリ本体に重みは含まれず、キャッシュもしません。",
    steps: [
      "この HTTPS プレビューを Safari で開きます。",
      "共有をタップし、「ホーム画面に追加」を選んで追加します。「Web アプリとして開く」が表示されたら有効にします。",
      "オンラインの状態で Archon の新しいアイコンを一度開きます。アプリの状態がオフライン起動の準備完了になるまで待ちます。",
      "オンライン中に F32 基準ファイルと実験的な8ビットファイルをダウンロードし、両方が「ファイル」に保存されたことを確認します。",
      "オフラインで比較するには、ホーム画面のアプリを開き、「ファイル」から2つを選択して読み込み、検証してから「Compare model outputs」を押します。自動実行はありません。",
    ],
    appStatus: "アプリファイル：",
    appStates: {
      checking: "オフライン用アプリファイルを確認中…",
      development: "開発サーバーはオフライン用アプリをキャッシュできません。ビルド済みの HTTPS プレビューを開いてください。",
      unsupported: "このブラウザーはオフラインアプリに対応していません。",
      preparing: "アプリファイルをキャッシュ中です。準備完了までページを開いたままにしてください。",
      ready: "オフライン起動の準備完了。モデルファイルは別に必要です。",
      error: "アプリファイルをキャッシュできませんでした。このページにはインターネットが必要です。",
    },
    modelStatus: "モデルファイル：",
    modelNotLoaded: "このセッションでは未検証です。両方を「ファイル」に保存し、ここで選択して読み込んでください。",
    modelLoaded: "両方の検査に合格し、このセッションで読み込み済みです。再起動後はもう一度選択してください。",
    modelFilesNote: "「ファイル」への保存状態はこのページから確認できません。選択後にファイルを検証します。重みはメモリ内だけにあり、アプリのキャッシュには入りません。",
    geometryTitle: "独立した幾何の結果",
    geometryNote: "この計算結果は2つのモデル出力とは別です。生のテキストと比較してください。モデルは幾何を検証せず、G4LO の完全な式は未解決です。",
  },
  ko: {
    title: "iPhone에 Archon 설치",
    intro: "홈 화면 추가는 한 번만 하면 됩니다. 공개 모델 파일 두 개는 따로 저장하세요. 앱에는 가중치가 포함되거나 캐시되지 않습니다.",
    steps: [
      "이 HTTPS 미리보기를 Safari에서 여세요.",
      "공유를 누르고 홈 화면에 추가를 선택한 뒤 추가하세요. 웹 앱으로 열기가 보이면 켜세요.",
      "온라인 상태에서 새 Archon 아이콘을 한 번 여세요. 앱 상태가 오프라인 실행 준비 완료로 바뀔 때까지 기다리세요.",
      "온라인에서 F32 기준 파일과 실험용 8비트 파일을 다운로드하고 두 파일이 파일 앱에 저장됐는지 확인하세요.",
      "오프라인 비교를 하려면 홈 화면 앱을 열고 파일 앱에서 두 파일을 선택해 불러오고 검증한 다음 Compare model outputs를 누르세요. 자동으로 실행되지는 않습니다.",
    ],
    appStatus: "앱 파일:",
    appStates: {
      checking: "오프라인 앱 파일 확인 중…",
      development: "개발 서버에서는 오프라인 앱을 캐시할 수 없습니다. 빌드된 HTTPS 미리보기를 여세요.",
      unsupported: "이 브라우저는 오프라인 앱 셸을 지원하지 않습니다.",
      preparing: "앱 파일을 캐시하고 있습니다. 준비 완료 상태가 될 때까지 페이지를 열어 두세요.",
      ready: "오프라인 실행 준비 완료. 모델 파일은 따로 필요합니다.",
      error: "앱 파일을 캐시하지 못했습니다. 이 페이지에는 인터넷이 필요합니다.",
    },
    modelStatus: "모델 파일:",
    modelNotLoaded: "이 세션에서 아직 검증되지 않았습니다. 두 파일을 파일 앱에 저장한 뒤 여기서 선택해 불러오세요.",
    modelLoaded: "두 파일이 검사를 통과했고 이번 세션에서 불러왔습니다. 다시 열 때마다 다시 선택하세요.",
    modelFilesNote: "이 페이지는 파일 앱에 저장됐는지 확인할 수 없습니다. 선택한 뒤에만 검증합니다. 파일은 메모리에만 있고 앱 캐시에는 저장되지 않습니다.",
    geometryTitle: "독립적인 기하 계산 결과",
    geometryNote: "이 계산은 두 모델 출력과 별개입니다. 원시 텍스트와 비교하세요. 어느 모델도 기하 계산을 검증하지 않으며 전체 G4LO 공식은 아직 정해지지 않았습니다.",
  },
  uk: {
    title: "Встановлення Archon на iPhone",
    intro: "Додавання на початковий екран потрібне лише один раз. Два публічні файли моделі збережіть окремо: застосунок не містить і не кешує ваги.",
    steps: [
      "Відкрийте цей HTTPS-перегляд у Safari.",
      "Натисніть «Поділитися», виберіть «На початковий екран», а потім «Додати». Якщо є опція відкриття як вебзастосунку, увімкніть її.",
      "Один раз відкрийте нову іконку Archon онлайн. Дочекайтеся повідомлення, що файли застосунку готові до офлайн-запуску.",
      "Поки є інтернет, завантажте еталонний F32-файл і експериментальний 8-бітний файл та перевірте, що обидва збережені у Файлах.",
      "Для офлайн-порівняння відкрийте застосунок з початкового екрана, виберіть обидва файли у Файлах, завантажте й перевірте їх, а тоді натисніть Compare model outputs. Автоматичного запуску немає.",
    ],
    appStatus: "Файли застосунку:",
    appStates: {
      checking: "Перевіряємо файли для офлайн-роботи…",
      development: "Сервер розробки не може кешувати офлайн-застосунок. Відкрийте зібраний HTTPS-перегляд.",
      unsupported: "Цей браузер не підтримує офлайн-оболонку застосунку.",
      preparing: "Кешуємо файли застосунку. Не закривайте сторінку до повідомлення про готовність.",
      ready: "Готово до офлайн-запуску. Файли моделі зберігаються окремо.",
      error: "Не вдалося кешувати файли застосунку; цій сторінці досі потрібен інтернет.",
    },
    modelStatus: "Файли моделі:",
    modelNotLoaded: "У цій сесії ще не перевірені. Збережіть обидва файли у Файлах, а потім виберіть і завантажте їх тут.",
    modelLoaded: "Обидва файли пройшли перевірку й завантажені для цієї сесії. Після кожного нового запуску виберіть їх знову.",
    modelFilesNote: "Сторінка не може перевірити, чи збережені файли у Файлах. Вони перевіряються лише після вибору, залишаються в пам’яті й не потрапляють до кешу застосунку.",
    geometryTitle: "Окремий геометричний результат",
    geometryNote: "Цей розрахунок незалежний від обох виходів моделі. Порівняйте з ним сирий текст; жодна модель не перевіряє геометрію, а повна формула G4LO залишається невизначеною.",
  },
};

export function getPwaInstallCopy(language: SiteLanguage) {
  return pwaInstallCopy[language];
}
