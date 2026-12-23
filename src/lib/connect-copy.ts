// Words of /connect, the page where a customer lets another app into their
// account (docs/IFC_VIEWER_SDK.md, "Sign customers in"). Ten languages.

export interface ConnectCopy {
  title: (app: string) => string; from: string; lead: string; workspace: string
  can: string; read: string; write: string; cannot: string; never: string
  notOurs: (origin: string) => string; company: string
  allow: string; cancel: string; undo: string; loading: string; retry: string; close: string
  signIn: string; signInText: string
  errors: Record<'unknown_app' | 'bad_redirect' | 'plan_required' | 'approval_required' | 'forbidden' | 'service_disabled' | 'other', string>
}

export const CONNECT_COPY: Record<string, ConnectCopy> = {
  en: { title: (a) => `Connect ${a} to your account?`, from: 'Asked by', lead: 'It will work with the models in this workspace:', workspace: 'Workspace',
    can: 'It will be able to', read: 'See your models and download them', write: 'Upload models and new versions', cannot: 'It will never see', never: 'Your password, your e-mail, your team, your invoices or anything else in your account',
    notOurs: (o) => `This app is not ours and we have not checked it. Continue only if you know and trust ${o}.`, company: 'You manage your company’s integrations: saying yes lets the rest of your team connect this app too.',
    allow: 'Allow', cancel: 'Cancel', undo: 'You can take the access back at any time in Workspace → API.', loading: 'Checking the app…', retry: 'Try again', close: 'You can close this window.',
    signIn: 'Sign in to continue', signInText: 'You sign in here, with us. The app never sees your password.',
    errors: { unknown_app: 'This app is not registered with IFC Viewer Online. Tell whoever sent you here.', bad_redirect: 'The app asked us to send you to an address it has not registered, so we have stopped here.', plan_required: 'Connecting apps needs a paid plan.', approval_required: 'Somebody who manages your company’s integrations has to connect this app first.', forbidden: 'Your role does not let you connect apps.', service_disabled: 'Connecting apps is not open yet.', other: 'We could not check the app. Your account has not changed.' } },
  es: { title: (a) => `¿Conectar ${a} a tu cuenta?`, from: 'Lo pide', lead: 'Trabajará con los modelos de este espacio:', workspace: 'Espacio',
    can: 'Podrá', read: 'Ver tus modelos y descargarlos', write: 'Subir modelos y versiones nuevas', cannot: 'Nunca verá', never: 'Tu contraseña, tu correo, tu equipo, tus facturas ni nada más de tu cuenta',
    notOurs: (o) => `Esta app no es nuestra y no la hemos revisado. Sigue solo si conoces ${o} y te fías.`, company: 'Gestionas las integraciones de tu empresa: si aceptas, el resto del equipo también podrá conectar esta app.',
    allow: 'Permitir', cancel: 'Cancelar', undo: 'Puedes retirar el acceso cuando quieras en Espacio → API.', loading: 'Comprobando la app…', retry: 'Reintentar', close: 'Ya puedes cerrar esta ventana.',
    signIn: 'Inicia sesión para continuar', signInText: 'Inicias sesión aquí, con nosotros. La app nunca ve tu contraseña.',
    errors: { unknown_app: 'Esta app no está registrada en IFC Viewer Online. Avisa a quien te ha enviado aquí.', bad_redirect: 'La app nos ha pedido enviarte a una dirección que no tiene registrada, así que nos hemos detenido aquí.', plan_required: 'Para conectar apps hace falta un plan de pago.', approval_required: 'Antes tiene que conectar esta app alguien que gestione las integraciones de tu empresa.', forbidden: 'Tu rol no permite conectar apps.', service_disabled: 'La conexión de apps todavía no está abierta.', other: 'No hemos podido comprobar la app. Tu cuenta no ha cambiado.' } },
  de: { title: (a) => `${a} mit Ihrem Konto verbinden?`, from: 'Angefragt von', lead: 'Die App arbeitet mit den Modellen in diesem Bereich:', workspace: 'Bereich',
    can: 'Sie darf', read: 'Ihre Modelle sehen und herunterladen', write: 'Modelle und neue Versionen hochladen', cannot: 'Sie sieht nie', never: 'Ihr Passwort, Ihre E-Mail-Adresse, Ihr Team, Ihre Rechnungen oder anderes aus Ihrem Konto',
    notOurs: (o) => `Diese App ist nicht von uns und wurde von uns nicht geprüft. Fahren Sie nur fort, wenn Sie ${o} kennen und vertrauen.`, company: 'Sie verwalten die Integrationen Ihrer Firma: Mit Ihrer Zustimmung kann auch Ihr Team diese App verbinden.',
    allow: 'Erlauben', cancel: 'Abbrechen', undo: 'Sie können den Zugriff jederzeit unter Bereich → API entziehen.', loading: 'App wird geprüft…', retry: 'Erneut versuchen', close: 'Sie können dieses Fenster schließen.',
    signIn: 'Zum Fortfahren anmelden', signInText: 'Sie melden sich hier bei uns an. Die App sieht Ihr Passwort nie.',
    errors: { unknown_app: 'Diese App ist nicht bei IFC Viewer Online registriert. Sagen Sie der Person Bescheid, die Sie hergeschickt hat.', bad_redirect: 'Die App wollte Sie an eine nicht registrierte Adresse schicken. Deshalb haben wir hier angehalten.', plan_required: 'Zum Verbinden von Apps ist ein kostenpflichtiger Plan nötig.', approval_required: 'Zuerst muss jemand diese App verbinden, der die Integrationen Ihrer Firma verwaltet.', forbidden: 'Mit Ihrer Rolle können Sie keine Apps verbinden.', service_disabled: 'Das Verbinden von Apps ist noch nicht freigeschaltet.', other: 'Wir konnten die App nicht prüfen. An Ihrem Konto hat sich nichts geändert.' } },
  fr: { title: (a) => `Connecter ${a} à votre compte ?`, from: 'Demandé par', lead: 'L’application travaillera avec les modèles de cet espace :', workspace: 'Espace',
    can: 'Elle pourra', read: 'Voir vos modèles et les télécharger', write: 'Envoyer des modèles et de nouvelles versions', cannot: 'Elle ne verra jamais', never: 'Votre mot de passe, votre e-mail, votre équipe, vos factures ni le reste de votre compte',
    notOurs: (o) => `Cette application n’est pas la nôtre et nous ne l’avons pas vérifiée. Continuez seulement si vous connaissez ${o} et lui faites confiance.`, company: 'Vous gérez les intégrations de votre entreprise : si vous acceptez, votre équipe pourra aussi connecter cette application.',
    allow: 'Autoriser', cancel: 'Annuler', undo: 'Vous pouvez retirer l’accès à tout moment dans Espace → API.', loading: 'Vérification de l’application…', retry: 'Réessayer', close: 'Vous pouvez fermer cette fenêtre.',
    signIn: 'Connectez-vous pour continuer', signInText: 'Vous vous connectez ici, chez nous. L’application ne voit jamais votre mot de passe.',
    errors: { unknown_app: 'Cette application n’est pas enregistrée auprès d’IFC Viewer Online. Prévenez la personne qui vous a envoyé ici.', bad_redirect: 'L’application voulait vous envoyer à une adresse non enregistrée : nous nous sommes arrêtés ici.', plan_required: 'Connecter des applications demande une offre payante.', approval_required: 'Une personne qui gère les intégrations de votre entreprise doit d’abord connecter cette application.', forbidden: 'Votre rôle ne permet pas de connecter des applications.', service_disabled: 'La connexion d’applications n’est pas encore ouverte.', other: 'Nous n’avons pas pu vérifier l’application. Votre compte n’a pas changé.' } },
  pt: { title: (a) => `Ligar ${a} à sua conta?`, from: 'Pedido por', lead: 'Vai trabalhar com os modelos deste espaço:', workspace: 'Espaço',
    can: 'Vai poder', read: 'Ver os seus modelos e descarregá-los', write: 'Enviar modelos e novas versões', cannot: 'Nunca verá', never: 'A sua palavra-passe, o seu e-mail, a sua equipa, as suas faturas nem mais nada da sua conta',
    notOurs: (o) => `Esta app não é nossa e não a verificámos. Continue só se conhecer ${o} e confiar.`, company: 'Gere as integrações da sua empresa: se aceitar, o resto da equipa também poderá ligar esta app.',
    allow: 'Permitir', cancel: 'Cancelar', undo: 'Pode retirar o acesso quando quiser em Espaço → API.', loading: 'A verificar a app…', retry: 'Tentar de novo', close: 'Já pode fechar esta janela.',
    signIn: 'Inicie sessão para continuar', signInText: 'Inicia sessão aqui, connosco. A app nunca vê a sua palavra-passe.',
    errors: { unknown_app: 'Esta app não está registada no IFC Viewer Online. Avise quem o enviou para aqui.', bad_redirect: 'A app pediu-nos para o enviar para um endereço que não registou, por isso parámos aqui.', plan_required: 'Para ligar apps é preciso um plano pago.', approval_required: 'Primeiro tem de ligar esta app alguém que gira as integrações da sua empresa.', forbidden: 'A sua função não permite ligar apps.', service_disabled: 'A ligação de apps ainda não está aberta.', other: 'Não conseguimos verificar a app. A sua conta não mudou.' } },
  it: { title: (a) => `Collegare ${a} al tuo account?`, from: 'Richiesto da', lead: 'Lavorerà con i modelli di questo spazio:', workspace: 'Spazio',
    can: 'Potrà', read: 'Vedere i tuoi modelli e scaricarli', write: 'Caricare modelli e nuove versioni', cannot: 'Non vedrà mai', never: 'La tua password, la tua e-mail, il tuo team, le tue fatture né altro del tuo account',
    notOurs: (o) => `Questa app non è nostra e non l’abbiamo verificata. Continua solo se conosci ${o} e ti fidi.`, company: 'Gestisci le integrazioni della tua azienda: se accetti, anche il resto del team potrà collegare questa app.',
    allow: 'Consenti', cancel: 'Annulla', undo: 'Puoi togliere l’accesso quando vuoi in Spazio → API.', loading: 'Verifica dell’app…', retry: 'Riprova', close: 'Puoi chiudere questa finestra.',
    signIn: 'Accedi per continuare', signInText: 'Accedi qui, con noi. L’app non vede mai la tua password.',
    errors: { unknown_app: 'Questa app non è registrata su IFC Viewer Online. Avvisa chi ti ha mandato qui.', bad_redirect: 'L’app ci ha chiesto di mandarti a un indirizzo che non ha registrato, quindi ci siamo fermati qui.', plan_required: 'Per collegare app serve un piano a pagamento.', approval_required: 'Prima deve collegare questa app chi gestisce le integrazioni della tua azienda.', forbidden: 'Il tuo ruolo non permette di collegare app.', service_disabled: 'Il collegamento di app non è ancora aperto.', other: 'Non siamo riusciti a verificare l’app. Il tuo account non è cambiato.' } },
  ca: { title: (a) => `Vols connectar ${a} al teu compte?`, from: 'Ho demana', lead: 'Treballarà amb els models d’aquest espai:', workspace: 'Espai',
    can: 'Podrà', read: 'Veure els teus models i descarregar-los', write: 'Pujar models i versions noves', cannot: 'No veurà mai', never: 'La teva contrasenya, el teu correu, el teu equip, les teves factures ni res més del teu compte',
    notOurs: (o) => `Aquesta app no és nostra i no l’hem revisada. Continua només si coneixes ${o} i te’n refies.`, company: 'Gestiones les integracions de la teva empresa: si acceptes, la resta de l’equip també podrà connectar aquesta app.',
    allow: 'Permet', cancel: 'Cancel·la', undo: 'Pots retirar l’accés quan vulguis a Espai → API.', loading: 'Comprovant l’app…', retry: 'Torna-ho a provar', close: 'Ja pots tancar aquesta finestra.',
    signIn: 'Inicia la sessió per continuar', signInText: 'Inicies la sessió aquí, amb nosaltres. L’app no veu mai la teva contrasenya.',
    errors: { unknown_app: 'Aquesta app no està registrada a IFC Viewer Online. Avisa qui t’ha enviat aquí.', bad_redirect: 'L’app ens ha demanat enviar-te a una adreça que no té registrada, i per això ens hem aturat aquí.', plan_required: 'Per connectar apps cal un pla de pagament.', approval_required: 'Abans ha de connectar aquesta app algú que gestioni les integracions de la teva empresa.', forbidden: 'El teu rol no permet connectar apps.', service_disabled: 'La connexió d’apps encara no està oberta.', other: 'No hem pogut comprovar l’app. El teu compte no ha canviat.' } },
  zh: { title: (a) => `将 ${a} 连接到您的账户？`, from: '请求来自', lead: '它将使用此工作区中的模型：', workspace: '工作区',
    can: '它可以', read: '查看并下载您的模型', write: '上传模型和新版本', cannot: '它永远看不到', never: '您的密码、邮箱、团队、发票以及账户中的其他内容',
    notOurs: (o) => `此应用不是我们的产品，我们也未审核过。仅当您了解并信任 ${o} 时才继续。`, company: '您负责管理公司的集成：同意后，团队其他成员也可以连接此应用。',
    allow: '允许', cancel: '取消', undo: '您可以随时在“工作区 → API”中收回访问权限。', loading: '正在核对应用…', retry: '重试', close: '您可以关闭此窗口。',
    signIn: '登录以继续', signInText: '您在我们的网站登录，应用永远看不到您的密码。',
    errors: { unknown_app: '此应用未在 IFC Viewer Online 注册。请告知让您来到这里的人。', bad_redirect: '此应用要求将您送往一个未注册的地址，因此我们在此停止。', plan_required: '连接应用需要付费方案。', approval_required: '需要先由管理贵公司集成的人员连接此应用。', forbidden: '您的角色无法连接应用。', service_disabled: '应用连接功能尚未开放。', other: '我们无法核对此应用。您的账户没有任何变化。' } },
  ja: { title: (a) => `${a} をアカウントに接続しますか？`, from: '要求元', lead: 'このワークスペースのモデルを使用します：', workspace: 'ワークスペース',
    can: 'できること', read: 'モデルの閲覧とダウンロード', write: 'モデルと新しいバージョンのアップロード', cannot: '見られないもの', never: 'パスワード、メールアドレス、チーム、請求書、その他のアカウント情報',
    notOurs: (o) => `このアプリは当社のものではなく、当社では審査していません。${o} を知っていて信頼できる場合のみ続けてください。`, company: 'あなたは会社の連携を管理しています。許可すると、チームの他のメンバーもこのアプリを接続できます。',
    allow: '許可する', cancel: 'キャンセル', undo: 'アクセスは「ワークスペース → API」でいつでも取り消せます。', loading: 'アプリを確認しています…', retry: 'もう一度試す', close: 'このウィンドウは閉じてかまいません。',
    signIn: '続けるにはサインインしてください', signInText: 'サインインは当社のこのページで行います。アプリにパスワードは見えません。',
    errors: { unknown_app: 'このアプリは IFC Viewer Online に登録されていません。案内した相手にお知らせください。', bad_redirect: 'アプリが未登録のアドレスへの移動を求めたため、ここで停止しました。', plan_required: 'アプリの接続には有料プランが必要です。', approval_required: '先に、会社の連携を管理する人がこのアプリを接続する必要があります。', forbidden: 'あなたの役割ではアプリを接続できません。', service_disabled: 'アプリの接続はまだ公開されていません。', other: 'アプリを確認できませんでした。アカウントに変更はありません。' } },
  th: { title: (a) => `เชื่อมต่อ ${a} กับบัญชีของคุณหรือไม่`, from: 'ขอโดย', lead: 'แอปจะทำงานกับโมเดลในพื้นที่ทำงานนี้:', workspace: 'พื้นที่ทำงาน',
    can: 'แอปจะทำได้', read: 'ดูและดาวน์โหลดโมเดลของคุณ', write: 'อัปโหลดโมเดลและเวอร์ชันใหม่', cannot: 'แอปจะไม่มีวันเห็น', never: 'รหัสผ่าน อีเมล ทีม ใบแจ้งหนี้ และข้อมูลอื่นในบัญชีของคุณ',
    notOurs: (o) => `แอปนี้ไม่ใช่ของเราและเราไม่ได้ตรวจสอบ ดำเนินการต่อเฉพาะเมื่อคุณรู้จักและไว้ใจ ${o}`, company: 'คุณดูแลการเชื่อมต่อของบริษัท หากอนุญาต คนอื่นในทีมจะเชื่อมต่อแอปนี้ได้ด้วย',
    allow: 'อนุญาต', cancel: 'ยกเลิก', undo: 'คุณยกเลิกสิทธิ์ได้ทุกเมื่อที่ พื้นที่ทำงาน → API', loading: 'กำลังตรวจสอบแอป…', retry: 'ลองอีกครั้ง', close: 'คุณปิดหน้าต่างนี้ได้แล้ว',
    signIn: 'ลงชื่อเข้าใช้เพื่อดำเนินการต่อ', signInText: 'คุณลงชื่อเข้าใช้กับเราที่หน้านี้ แอปจะไม่มีวันเห็นรหัสผ่านของคุณ',
    errors: { unknown_app: 'แอปนี้ไม่ได้ลงทะเบียนกับ IFC Viewer Online โปรดแจ้งผู้ที่ส่งคุณมาที่นี่', bad_redirect: 'แอปขอให้เราส่งคุณไปยังที่อยู่ที่ไม่ได้ลงทะเบียน เราจึงหยุดไว้ที่นี่', plan_required: 'การเชื่อมต่อแอปต้องใช้แพ็กเกจแบบชำระเงิน', approval_required: 'ผู้ดูแลการเชื่อมต่อของบริษัทคุณต้องเชื่อมต่อแอปนี้ก่อน', forbidden: 'บทบาทของคุณไม่สามารถเชื่อมต่อแอปได้', service_disabled: 'การเชื่อมต่อแอปยังไม่เปิดให้ใช้', other: 'เราตรวจสอบแอปไม่สำเร็จ บัญชีของคุณไม่มีการเปลี่ยนแปลง' } },
}

export const connectCopy = (lang: string): ConnectCopy => CONNECT_COPY[lang.slice(0, 2)] ?? CONNECT_COPY.en
