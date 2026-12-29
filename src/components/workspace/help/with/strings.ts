// ─── Words of "Do it with me" ─────────────────────────────────────────────────
// The key is the English text. Rows: en|es|ca|fr|de|it|pt|ja|zh|th.

import { useCallback } from 'react'
import { useTranslation } from 'react-i18next'

const LANGS = ['es', 'ca', 'fr', 'de', 'it', 'pt', 'ja', 'zh', 'th']

const SHEET = `
Do it with me|Hazlo conmigo|Fes-ho amb mi|Faites-le avec moi|Gemeinsam ausprobieren|Fallo con me|Faça comigo|一緒にやってみる|跟我一起做|ทำไปด้วยกัน
Done. That is all there is to it.|Hecho. No tiene más.|Fet. No té més.|C’est fait. Il n’y a rien de plus.|Fertig. Mehr ist es nicht.|Fatto. È tutto qui.|Feito. É só isso.|できました。これだけです。|完成了，就这么简单。|เสร็จแล้ว มีเท่านี้เอง
{{n}} of {{of}}|{{n}} de {{of}}|{{n}} de {{of}}|{{n}} sur {{of}}|{{n}} von {{of}}|{{n}} di {{of}}|{{n}} de {{of}}|{{of}} の {{n}}|第 {{n}} 步，共 {{of}} 步|{{n}} จาก {{of}}
It is not on this page.|No está en esta página.|No és en aquesta pàgina.|Ce n’est pas sur cette page.|Auf dieser Seite ist es nicht.|Non è in questa pagina.|Não está nesta página.|このページにはありません。|不在这个页面上。|ไม่ได้อยู่ในหน้านี้
Go there|Ir allí|Anar-hi|Y aller|Dorthin gehen|Vai lì|Ir para lá|そこへ移動|前往|ไปที่นั่น
Leave it|Dejarlo|Deixar-ho|Arrêter|Beenden|Lascia perdere|Parar|やめる|退出|หยุด
Press here and choose the IFC file of your building.|Pulsa aquí y elige el archivo IFC de tu edificio.|Prem aquí i tria el fitxer IFC del teu edifici.|Appuyez ici et choisissez le fichier IFC de votre bâtiment.|Klicken Sie hier und wählen Sie die IFC-Datei Ihres Gebäudes.|Premi qui e scegli il file IFC del tuo edificio.|Clique aqui e escolha o arquivo IFC do seu edifício.|ここを押して、建物の IFC ファイルを選びます。|按这里，选择您建筑的 IFC 文件。|กดตรงนี้แล้วเลือกไฟล์ IFC ของอาคารคุณ
Write what has to be done, for when and who. Then press Enter.|Escribe qué hay que hacer, para cuándo y quién. Después pulsa Intro.|Escriu què s’ha de fer, per a quan i qui. Després prem Retorn.|Écrivez ce qu’il faut faire, pour quand et qui. Puis appuyez sur Entrée.|Schreiben Sie, was zu tun ist, bis wann und wer. Drücken Sie dann die Eingabetaste.|Scrivi che cosa c’è da fare, per quando e chi. Poi premi Invio.|Escreva o que fazer, para quando e quem. Depois pressione Enter.|何を、いつまでに、誰がするかを書いて、Enter を押します。|写下要做什么、何时完成、由谁来做，然后按回车键。|เขียนว่าต้องทำอะไร เมื่อไร และใครทำ แล้วกด Enter
Press the line to open it.|Pulsa la línea para abrirla.|Prem la línia per obrir-la.|Appuyez sur la ligne pour l’ouvrir.|Klicken Sie auf die Zeile, um sie zu öffnen.|Premi la riga per aprirla.|Clique na linha para abri-la.|行を押して開きます。|按这一行将其打开。|กดที่บรรทัดเพื่อเปิด
Press here and choose who does it.|Pulsa aquí y elige quién lo hace.|Prem aquí i tria qui ho fa.|Appuyez ici et choisissez qui le fait.|Klicken Sie hier und wählen Sie, wer es macht.|Premi qui e scegli chi lo fa.|Clique aqui e escolha quem faz.|ここを押して、担当者を選びます。|按这里，选择由谁来做。|กดตรงนี้แล้วเลือกว่าใครทำ
Press “Compare two versions”.|Pulsa «Comparar dos versiones».|Prem «Comparar dues versions».|Appuyez sur « Comparer deux versions ».|Klicken Sie auf „Zwei Versionen vergleichen“.|Premi «Confronta due versioni».|Clique em “Comparar duas versões”.|「2つの版を比べる」を押します。|按“对比两个版本”。|กด “เปรียบเทียบสองเวอร์ชัน”
Press “Clashes between models”.|Pulsa «Choques entre modelos».|Prem «Xocs entre models».|Appuyez sur « Conflits entre maquettes ».|Klicken Sie auf „Kollisionen zwischen Modellen“.|Premi «Interferenze tra modelli».|Clique em “Conflitos entre modelos”.|「モデル間の干渉」を押します。|按“模型之间的碰撞”。|กด “การชนกันระหว่างโมเดล”
Press “Photos on the plan”.|Pulsa «Fotos sobre el plano».|Prem «Fotos sobre el plànol».|Appuyez sur « Photos sur le plan ».|Klicken Sie auf „Fotos auf dem Plan“.|Premi «Foto sulla pianta».|Clique em “Fotos na planta”.|「平面図上の写真」を押します。|按“平面图上的照片”。|กด “รูปถ่ายบนแปลน”
Choose the project.|Elige el proyecto.|Tria el projecte.|Choisissez le projet.|Wählen Sie das Projekt.|Scegli il progetto.|Escolha o projeto.|プロジェクトを選びます。|选择项目。|เลือกโครงการ
Choose the other version and press “Compare”.|Elige la otra versión y pulsa «Comparar».|Tria l’altra versió i prem «Comparar».|Choisissez l’autre version et appuyez sur « Comparer ».|Wählen Sie die andere Version und klicken Sie auf „Vergleichen“.|Scegli l’altra versione e premi «Confronta».|Escolha a outra versão e clique em “Comparar”.|もう一方の版を選び、「比較」を押します。|选择另一个版本，然后按“比较”。|เลือกอีกเวอร์ชันหนึ่ง แล้วกด “เปรียบเทียบ”
Press one to see it in the model.|Pulsa uno para verlo en el modelo.|Prem-ne un per veure’l al model.|Appuyez sur l’un d’eux pour le voir dans la maquette.|Klicken Sie auf eine, um sie im Modell zu sehen.|Premine una per vederla nel modello.|Clique em um para vê-lo no modelo.|1つ押すと、モデルの中で見られます。|按其中一项，即可在模型中查看。|กดหนึ่งรายการเพื่อดูในโมเดล
Press a photo to see where it was taken.|Pulsa una foto para ver dónde se hizo.|Prem una foto per veure on es va fer.|Appuyez sur une photo pour voir où elle a été prise.|Klicken Sie auf ein Foto, um zu sehen, wo es aufgenommen wurde.|Premi una foto per vedere dove è stata scattata.|Clique em uma foto para ver onde foi tirada.|写真を押すと、撮った場所が分かります。|按一张照片，查看它的拍摄位置。|กดรูปเพื่อดูว่าถ่ายที่ไหน
`

export const DICT: Record<string, string[]> = Object.fromEntries(SHEET.trim().split('\n').map((line) => { const [en, ...rest] = line.split('|'); return [en, rest] }))
export function withT(lang: string, text: string, vars?: Record<string, unknown>): string {
  const i = LANGS.indexOf(lang.slice(0, 2)), t = (i >= 0 && DICT[text]?.[i]) || text
  return vars ? t.replace(/\{\{(\w+)\}\}/g, (_, k: string) => String(vars[k] ?? '')) : t
}
export function useWith(): (text: string, vars?: Record<string, unknown>) => string { const { i18n } = useTranslation(), lang = i18n?.language || 'en'; return useCallback((text, vars) => withT(lang, text, vars), [lang]) }
