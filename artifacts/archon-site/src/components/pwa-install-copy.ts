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
    intro: "The Home Screen setup is one-time. The app does not bundle the two public model files or put them in the service-worker cache.",
    steps: [
      "Open this HTTPS preview in Safari.",
      "Tap Share, choose Add to Home Screen, then Add. If Safari shows Open as Web App, turn it on.",
      "Open the new Archon icon once while online. Wait for the app status below to say the app files are ready for offline launch.",
      "While online, download the F32 reference and experimental 8-bit file. Keep the Files copies as backups.",
      "Select both files in Archon, choose Keep verified public models on this device, and load them. After relaunch, use Load saved files, then Compare model outputs; browser storage can still be cleared, so keep the Files backups. Nothing runs automatically.",
    ],
    appStatus: "App files:",
    appStates: {
      checking: "Checking the offline app files…",
      development: "This development server cannot cache an offline app. Open the built HTTPS preview instead.",
      unsupported: "This browser does not support an offline app shell.",
      preparing: "Caching app files. Keep the page open until it reports ready.",
      ready: "This page can open offline. You still need the model file.",
      error: "App files could not be cached; this page still needs internet.",
    },
    modelStatus: "Model files:",
    modelNotLoaded: "Not verified in this session. Select both files and load them; keeping them in this browser is optional.",
    modelLoaded: "Both files passed their checks and are loaded for this session. If saved on this device, use Load saved files after relaunch.",
    modelFilesNote: "Model files are stored separately from the app shell. Optional browser storage is local but may be cleared by the browser; keep a backup in Files. Prompts and outputs are not saved automatically.",
    geometryTitle: "Independent geometry result",
    geometryNote: "This calculator result is separate from both model outputs. Compare the raw text with it; neither model verifies the geometry, and the full G4LO formula remains unresolved.",
  },
  "en-GB": {
    title: "Install Archon on your iPhone",
    intro: "The Home Screen setup is one-time. The app does not bundle the two public model files or put them in the service-worker cache.",
    steps: [
      "Open this HTTPS preview in Safari.",
      "Tap Share, choose Add to Home Screen, then Add. If Safari shows Open as Web App, turn it on.",
      "Open the new Archon icon once while online. Wait for the app status below to say the app files are ready for offline launch.",
      "While online, download the F32 reference and experimental 8-bit file. Keep the Files copies as backups.",
      "Select both files in Archon, choose Keep verified public models on this device, and load them. After relaunch, use Load saved files; browser storage can still be cleared, so keep the Files backups. Nothing runs automatically.",
    ],
    appStatus: "App files:",
    appStates: {
      checking: "Checking the offline app files…",
      development: "This development server cannot cache an offline app. Open the built HTTPS preview instead.",
      unsupported: "This browser does not support an offline app shell.",
      preparing: "Caching app files. Keep the page open until it reports ready.",
      ready: "This page can open offline. You still need the model file.",
      error: "App files could not be cached; this page still needs internet.",
    },
    modelStatus: "Model files:",
    modelNotLoaded: "Not verified in this session. Select both files and load them; keeping them in this browser is optional.",
    modelLoaded: "Both files passed their checks and are loaded for this session. If saved on this device, use Load saved files after relaunch.",
    modelFilesNote: "Model files are stored separately from the app shell. Optional browser storage is local but may be cleared by the browser; keep a backup in Files. Prompts and outputs are not saved automatically.",
    geometryTitle: "Independent geometry result",
    geometryNote: "This calculator result is separate from both model outputs. Compare the raw text with it; neither model verifies the geometry, and the full G4LO formula remains unresolved.",
  },
  es: {
    title: "Instala Archon en tu iPhone",
    intro: "La instalación en la pantalla de inicio se hace una sola vez. La app no incluye los dos archivos públicos del modelo ni los guarda en la caché del service worker.",
    steps: [
      "Abre esta vista previa HTTPS en Safari.",
      "Pulsa Compartir, elige Añadir a pantalla de inicio y pulsa Añadir. Si aparece Abrir como app web, actívalo.",
      "Abre una vez el nuevo icono de Archon mientras tienes conexión. Espera a que el estado indique que los archivos de la app están listos para abrirse sin conexión.",
      "Con conexión, descarga la referencia F32 y el archivo experimental de 8 bits. Conserva copias en Archivos como respaldo.",
      "Selecciona ambos archivos en Archon, activa “Keep verified public models on this device” y cárgalos. Tras volver a abrir la app, pulsa “Load saved files” y luego “Compare model outputs”. El navegador puede borrar su almacenamiento, así que conserva el respaldo en Archivos. Nada se ejecuta automáticamente.",
    ],
    appStatus: "Archivos de la app:",
    appStates: {
      checking: "Comprobando los archivos de la app…",
      development: "Este servidor de desarrollo no puede guardar la app para usarla sin conexión. Abre la vista previa HTTPS compilada.",
      unsupported: "Este navegador no admite una app sin conexión.",
      preparing: "Guardando los archivos de la app. Mantén la página abierta hasta que indique que está lista.",
      ready: "La página puede abrirse sin conexión. Aún necesitas el archivo del modelo.",
      error: "No se pudieron guardar los archivos de la app; esta página aún necesita internet.",
    },
    modelStatus: "Archivos del modelo:",
    modelNotLoaded: "Aún no se han verificado en esta sesión. Selecciona y carga ambos archivos; guardarlos en este navegador es opcional.",
    modelLoaded: "Ambos archivos superaron las comprobaciones y están cargados en esta sesión. Si los guardaste en este dispositivo, usa “Load saved files” después de volver a abrir la app.",
    modelFilesNote: "Los archivos del modelo se guardan por separado de la app. El almacenamiento opcional del navegador es local, pero el navegador puede borrarlo; conserva una copia en Archivos. Las instrucciones y respuestas no se guardan automáticamente.",
    geometryTitle: "Resultado geométrico independiente",
    geometryNote: "Este cálculo es independiente de las dos salidas del modelo. Compara con él el texto sin procesar; ninguno de los modelos verifica la geometría y la fórmula G4LO completa sigue sin resolverse.",
  },
  fr: {
    title: "Installer Archon sur votre iPhone",
    intro: "L’ajout à l’écran d’accueil ne se fait qu’une fois. Les deux fichiers publics du modèle ne sont pas inclus dans l’application ni dans le cache du service worker.",
    steps: [
      "Ouvrez cet aperçu HTTPS dans Safari.",
      "Touchez Partager, choisissez Sur l’écran d’accueil, puis Ajouter. Si l’option Ouvrir comme app web apparaît, activez-la.",
      "Ouvrez une fois la nouvelle icône Archon en ligne. Attendez que l’état indique que les fichiers de l’application sont prêts à être lancés hors ligne.",
      "En ligne, téléchargez la référence F32 et le fichier expérimental 8 bits. Gardez les copies dans Fichiers comme sauvegarde.",
      "Sélectionnez les deux fichiers dans Archon, activez “Keep verified public models on this device”, puis chargez-les. Après une nouvelle ouverture, utilisez “Load saved files”, puis “Compare model outputs”. Le navigateur peut effacer son stockage ; gardez donc les copies dans Fichiers. Rien ne s’exécute automatiquement.",
    ],
    appStatus: "Fichiers de l’application :",
    appStates: {
      checking: "Vérification des fichiers hors ligne…",
      development: "Ce serveur de développement ne peut pas mettre en cache l’application hors ligne. Ouvrez plutôt l’aperçu HTTPS compilé.",
      unsupported: "Ce navigateur ne prend pas en charge l’application hors ligne.",
      preparing: "Mise en cache des fichiers. Gardez la page ouverte jusqu’à l’état prêt.",
      ready: "Cette page peut s’ouvrir hors ligne. Le fichier du modèle reste nécessaire.",
      error: "Impossible de mettre les fichiers en cache ; cette page nécessite toujours Internet.",
    },
    modelStatus: "Fichiers du modèle :",
    modelNotLoaded: "Pas encore vérifiés pour cette session. Sélectionnez et chargez les deux fichiers ; leur stockage dans ce navigateur est facultatif.",
    modelLoaded: "Les deux fichiers ont réussi leurs vérifications et sont chargés pour cette session. S’ils sont enregistrés sur cet appareil, utilisez “Load saved files” après la réouverture.",
    modelFilesNote: "Les fichiers du modèle sont séparés de l’application. Le stockage facultatif du navigateur reste local, mais peut être effacé ; gardez une copie dans Fichiers. Les prompts et sorties ne sont pas enregistrés automatiquement.",
    geometryTitle: "Résultat géométrique indépendant",
    geometryNote: "Ce calcul est séparé des deux sorties du modèle. Comparez le texte brut à ce résultat ; aucun modèle ne vérifie la géométrie et la formule G4LO complète reste indéfinie.",
  },
  ja: {
    title: "iPhone に Archon を追加",
    intro: "ホーム画面への追加は一度だけです。公開モデルの2ファイルはアプリ本体にもサービスワーカーのキャッシュにも含まれません。",
    steps: [
      "この HTTPS プレビューを Safari で開きます。",
      "共有をタップし、「ホーム画面に追加」を選んで追加します。「Web アプリとして開く」が表示されたら有効にします。",
      "オンラインの状態で Archon の新しいアイコンを一度開きます。アプリの状態がオフライン起動の準備完了になるまで待ちます。",
      "オンライン中に F32 基準ファイルと実験的な8ビットファイルをダウンロードします。「ファイル」アプリにもバックアップを残してください。",
      "Archon で2つのファイルを選択し、「Keep verified public models on this device」を選んで読み込みます。再起動後は「Load saved files」を使い、「Compare model outputs」を押します。ブラウザーの保存データが消去される場合があるため、「ファイル」アプリのバックアップを残してください。自動実行はありません。",
    ],
    appStatus: "アプリファイル：",
    appStates: {
      checking: "オフライン用アプリファイルを確認中…",
      development: "開発サーバーはオフライン用アプリをキャッシュできません。ビルド済みの HTTPS プレビューを開いてください。",
      unsupported: "このブラウザーはオフラインアプリに対応していません。",
      preparing: "アプリファイルをキャッシュ中です。準備完了までページを開いたままにしてください。",
      ready: "このページはオフラインで開けます。モデルファイルは別途必要です。",
      error: "アプリファイルをキャッシュできませんでした。このページにはインターネットが必要です。",
    },
    modelStatus: "モデルファイル：",
    modelNotLoaded: "このセッションでは未検証です。2つのファイルを選択して読み込んでください。ブラウザーへの保存は任意です。",
    modelLoaded: "両方の検査に合格し、このセッションで読み込み済みです。この端末に保存した場合は、再起動後に「Load saved files」を使います。",
    modelFilesNote: "モデルファイルはアプリ本体とは別に保存します。ブラウザーへの保存は端末内ですが、消去される場合があります。「ファイル」アプリにもバックアップを残してください。プロンプトと出力は自動保存されません。",
    geometryTitle: "独立した幾何の結果",
    geometryNote: "この計算結果は2つのモデル出力とは別です。生のテキストと比較してください。モデルは幾何を検証せず、G4LO の完全な式は未解決です。",
  },
  ko: {
    title: "iPhone에 Archon 설치",
    intro: "홈 화면 추가는 한 번만 하면 됩니다. 공개 모델 파일 두 개는 앱에 포함되지 않으며 서비스 워커 캐시에도 저장되지 않습니다.",
    steps: [
      "이 HTTPS 미리보기를 Safari에서 여세요.",
      "공유를 누르고 홈 화면에 추가를 선택한 뒤 추가하세요. 웹 앱으로 열기가 보이면 켜세요.",
      "온라인 상태에서 새 Archon 아이콘을 한 번 여세요. 앱 상태가 오프라인 실행 준비 완료로 바뀔 때까지 기다리세요.",
      "온라인에서 F32 기준 파일과 실험용 8비트 파일을 다운로드하세요. 파일 앱에 백업을 남겨 두세요.",
      "Archon에서 두 파일을 선택하고 “Keep verified public models on this device”를 선택한 뒤 불러오세요. 다시 실행한 뒤에는 “Load saved files”를 누른 다음 “Compare model outputs”를 누르세요. 브라우저 저장 공간은 지워질 수 있으므로 파일 앱 백업을 유지하세요. 자동 실행은 없습니다.",
    ],
    appStatus: "앱 파일:",
    appStates: {
      checking: "오프라인 앱 파일 확인 중…",
      development: "개발 서버에서는 오프라인 앱을 캐시할 수 없습니다. 빌드된 HTTPS 미리보기를 여세요.",
      unsupported: "이 브라우저는 오프라인 앱 셸을 지원하지 않습니다.",
      preparing: "앱 파일을 캐시하고 있습니다. 준비 완료 상태가 될 때까지 페이지를 열어 두세요.",
      ready: "이 페이지는 오프라인으로 열 수 있습니다. 모델 파일은 별도로 필요합니다.",
      error: "앱 파일을 캐시하지 못했습니다. 이 페이지에는 인터넷이 필요합니다.",
    },
    modelStatus: "모델 파일:",
    modelNotLoaded: "이 세션에서 아직 검증되지 않았습니다. 두 파일을 선택해 불러오세요. 브라우저에 저장하는 것은 선택 사항입니다.",
    modelLoaded: "두 파일이 검사를 통과했고 이번 세션에서 불러왔습니다. 이 기기에 저장했다면 다시 열 때 “Load saved files”를 사용하세요.",
    modelFilesNote: "모델 파일은 앱과 별도로 저장됩니다. 브라우저 저장은 기기 안에서만 되지만 브라우저가 지울 수 있으므로 파일 앱에 백업을 남겨 두세요. 프롬프트와 출력은 자동 저장되지 않습니다.",
    geometryTitle: "독립적인 기하 계산 결과",
    geometryNote: "이 계산은 두 모델 출력과 별개입니다. 원시 텍스트와 비교하세요. 어느 모델도 기하 계산을 검증하지 않으며 전체 G4LO 공식은 아직 정해지지 않았습니다.",
  },
  uk: {
    title: "Встановлення Archon на iPhone",
    intro: "Додати Archon на початковий екран потрібно лише один раз. Два публічні файли моделі не входять до застосунку й не кешуються service worker.",
    steps: [
      "Відкрийте цей HTTPS-перегляд у Safari.",
      "Натисніть «Поділитися», виберіть «На початковий екран», а потім «Додати». Якщо є опція відкриття як вебзастосунку, увімкніть її.",
      "Один раз відкрийте нову іконку Archon онлайн. Дочекайтеся повідомлення, що файли застосунку готові до офлайн-запуску.",
      "Поки є інтернет, завантажте еталонний F32-файл і експериментальний 8-бітний файл. Залиште копії у Файлах як резерв.",
      "Виберіть обидва файли в Archon, увімкніть “Keep verified public models on this device” і завантажте їх. Після повторного запуску натисніть “Load saved files”, а потім “Compare model outputs”. Браузер може очистити локальне сховище, тож зберігайте резервні копії у Файлах. Автоматичного запуску немає.",
    ],
    appStatus: "Файли застосунку:",
    appStates: {
      checking: "Перевіряємо файли для офлайн-роботи…",
      development: "Сервер розробки не може кешувати офлайн-застосунок. Відкрийте зібраний HTTPS-перегляд.",
      unsupported: "Цей браузер не підтримує офлайн-оболонку застосунку.",
      preparing: "Кешуємо файли застосунку. Не закривайте сторінку до повідомлення про готовність.",
      ready: "Цю сторінку можна відкрити офлайн. Файл моделі потрібен окремо.",
      error: "Не вдалося кешувати файли застосунку; цій сторінці досі потрібен інтернет.",
    },
    modelStatus: "Файли моделі:",
    modelNotLoaded: "У цій сесії ще не перевірені. Виберіть і завантажте обидва файли; збереження в браузері необов’язкове.",
    modelLoaded: "Обидва файли пройшли перевірку й завантажені для цієї сесії. Якщо ви зберегли їх на пристрої, після запуску натисніть “Load saved files”.",
    modelFilesNote: "Файли моделі зберігаються окремо від застосунку. Браузерне сховище локальне, але браузер може його очистити; тримайте резерв у Файлах. Запити та відповіді не зберігаються автоматично.",
    geometryTitle: "Окремий геометричний результат",
    geometryNote: "Цей розрахунок незалежний від обох виходів моделі. Порівняйте з ним сирий текст; жодна модель не перевіряє геометрію, а повна формула G4LO залишається невизначеною.",
  },
};

export function getPwaInstallCopy(language: SiteLanguage) {
  return pwaInstallCopy[language];
}
