// Words of the 3D scenes (src/lib/blog-scenes.ts) in this language.
import { registerSceneCopy } from '../blog-scenes'

registerSceneCopy('pt', {
  clips: {
    breaks: ["O que uma má exportação faz a um bom modelo", "Um edifício de escritórios separado por pavimentos: 36 móveis caem para o pavimento de baixo, faltam 21 paredes, um pavimento inteiro vira IfcBuildingElementProxy e o modelo termina longe do seu terreno."],
    storeys: ["Como o IFC organiza um edifício em pavimentos", "Os quatro pavimentos se separam e mostram a árvore que existe dentro do arquivo. Se os 36 móveis do pavimento 02 são atribuídos ao 01, somem de um quantitativo e inflam o outro."],
    classes: ["Cada objeto de um arquivo IFC tem uma classe", "O mesmo edifício organizado por classe: 167 IfcWindow, 88 IfcWall, 144 IfcFurniture, 11 IfcSlab, 49 IfcDoor e 6 IfcStairFlight. É a classe que permite filtrar, contar e verificar."],
    guid: ["Dois objetos com o mesmo GlobalId", "Duas mesas têm o mesmo identificador. Um comentário BCF que cite esse GlobalId aponta para as duas e pode abrir na errada."],
    revisions: ["GlobalIds estáveis e regenerados entre revisões", "Enquanto os identificadores se mantêm, cada janela da revisão 2 se reconhece na 3. Se a exportação os regenera, todos os vínculos se rompem e tudo parece novo."],
    coords: ["Como a conversão de mapa posiciona um modelo IFC", "O modelo é exportado em 0, 0, 0 e fica fora do seu terreno. O IfcMapConversion o leva ao ponto topográfico, aqui E 292082,40, N 5630531,30."],
    severity: ["Muitos avisos leves contra um erro estrutural", "Janelas e portas com avisos deixam um modelo utilizável. Um único pavimento que perde seu lugar na estrutura torna o arquivo impróprio para envio."],
    lighten: ["Um IFC mais leve: tire o que ninguém pediu", "144 móveis e 49 portas saem do modelo. Ficam a estrutura e a envoltória, e quem recebe abre um arquivo mais leve."],
    wallpset: ["O que um arquivo IFC sabe sobre uma única parede", "Uma parede externa sai do edifício com suas propriedades. IsExternal e LoadBearing vêm do tipo; FireRating não está lá."],
  },
  stills: {
    'ifc-export-missing-walls': ["Edifício de escritórios com os pavimentos separados; faltam as paredes do pavimento 01 e uma etiqueta diz IfcWall", "As 21 paredes de um pavimento se perderam na exportação. Sem contar por classe, é fácil não perceber."],
    'ifc-model-far-from-plot': ["Edifício de escritórios longe do contorno verde que marca seu terreno", "O modelo está inteiro, mas foi gravado com a origem errada: fica longe do terreno a que pertence."],
    'ifc-storey-building-element-proxy': ["Último pavimento de um edifício de escritórios em cinza liso com a etiqueta IfcBuildingElementProxy", "A geometria está lá, a classe não: como IfcBuildingElementProxy, este pavimento sai dos quantitativos e das regras."],
    'ifc-structural-error-storey': ["Um pavimento em vermelho deslocado para fora de um edifício de escritórios, com a etiqueta IfcRelAggregates", "Uma relação IfcRelAggregates quebrada deixa um pavimento inteiro fora do edifício. Esse único erro pesa mais que cem nomes vazios."],
    'ifc-duplicate-globalid-two-desks': ["Térreo com duas mesas erguidas sob o mesmo GlobalId e um comentário BCF laranja ligado às duas", "Um GlobalId em duas mesas: o comentário não tem como saber sobre qual foi escrito."],
    'ifc-spatial-structure-four-storeys': ["Edifício de escritórios separado em quatro pavimentos com etiquetas de Pavimento 00 a Pavimento 03", "A estrutura espacial de um arquivo IFC: cada elemento pertence a um pavimento, e os pavimentos pertencem ao edifício."],
    'ifc-desks-in-wrong-storey': ["Móveis em vermelho no pavimento 01 de um edifício de escritórios e o pavimento 02 vazio", "Os 36 móveis foram modelados para o pavimento 02, mas estão atribuídos ao 01. Os quantitativos dos dois pavimentos saem errados."],
    'ifc-wall-property-set-fire-rating-missing': ["Parede externa diante de um edifício com uma ficha: IsExternal TRUE, LoadBearing TRUE, FireRating falta", "Dois valores chegam à parede pelo tipo. A resistência ao fogo não está nem na parede nem no tipo, então a verificação de incêndio não tem o que ler."],
    'ifc-revisions-stable-globalids': ["Duas revisões de um edifício de escritórios unidas por linhas verdes de janela a janela", "Com GlobalIds estáveis, cada janela é reconhecida na revisão seguinte: comentários e comparações continuam válidos."],
    'ifc-revisions-changed-globalids': ["Duas revisões de um edifício de escritórios com as linhas entre as janelas vermelhas e cortadas", "Com GlobalIds novos nada é reconhecido: a comparação mostra tudo como excluído e tudo como adicionado."],
    'ifc-classes-sorted-office-building': ["Edifício de escritórios separado em seis grupos: janelas, paredes, móveis, lajes, portas e lances de escada, cada um com seu número", "537 elementos organizados por classe IFC. É essa estrutura que um filtro, um quantitativo ou um script lê."],
    'ifc-export-structure-only-lighter': ["Edifício de escritórios separado por pavimentos, sem móveis nem portas, reduzido a estrutura e envoltória", "O que resta ao tirar 144 móveis e 49 portas: suficiente para coordenar a estrutura, com muito menos objetos para carregar."],
    'ifc-health-score-small-warnings': ["Edifício de escritórios com janelas e portas em âmbar nos quatro pavimentos", "Em âmbar, os elementos com avisos leves, como um nome vazio. Baixam a pontuação, mas o modelo ainda serve."],
  },
  ads: {
    'ad-health': ["Health Score: o que corrigir primeiro", "Uma nota para a saúde do modelo e as regras por trás."],
    'ad-clash': ["Detecção de conflitos entre modelos", "Conflitos entre disciplinas, agrupados e prontos a atribuir."],
    'ad-bcf': ["De conflitos a BCF em um clique", "Problemas em BCF, cada um com a vista que o mostra."],
    'ad-ids': ["Verificação IDS no navegador", "Verifique o modelo com o IDS do cliente no navegador."],
    'ad-mep': ["Cada duto e tubulação, no navegador", "Modelos de instalações verificados: sistemas e tipos em falta."],
    'ad-bridge': ["Uma ponte de 31 km, no navegador", "Modelos de infraestrutura em IFC 4.3, verificados como edifícios."],
    'ad-files': ["Solte um ZIP e tenha um CDE organizado", "Largue um ZIP e obtenha pastas, pré-visualizações e atribuições."],
    'ad-roles': ["Lugares grátis para revisores", "Funções a partir de modelos, em palavras simples."],
    'ad-tender': ["Cláusulas da licitação, verificadas no modelo", "Cada requisito do concurso com a sua origem e evidência."],
    'ad-brand': ["Sua marca em cada relatório", "O seu logótipo e cores em cada relatório."],
  },
})
