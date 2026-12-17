// Words of the 3D scenes (src/lib/blog-scenes.ts) in this language.
import { registerSceneCopy } from '../blog-scenes'

registerSceneCopy('zh', {
  clips: {
    breaks: ["一次糟糕的导出会如何破坏好模型", "一栋办公楼按楼层拆开：36 件家具掉到下一层，21 面墙消失，整个楼层变成 IfcBuildingElementProxy，最后模型远离了自己的地块。"],
    storeys: ["IFC 如何把建筑组织成楼层", "四个楼层依次分开，展示文件内部的树状结构。如果 02 层的 36 件家具被归到 01 层，一张清单会缺少它们，另一张则会多出来。"],
    classes: ["IFC 文件中的每个对象都有类", "同一栋建筑按类排列：167 个 IfcWindow、88 个 IfcWall、144 个 IfcFurniture、11 个 IfcSlab、49 个 IfcDoor 和 6 个 IfcStairFlight。有了类，才能筛选、统计和检查。"],
    guid: ["两个对象共用一个 GlobalId", "两张桌子带有同一个标识符。引用该 GlobalId 的 BCF 批注会同时指向两者，可能打开错误的那一个。"],
    revisions: ["版本之间保持稳定与重新生成的 GlobalId", "标识符不变时，版本 2 的每扇窗都能在版本 3 中找到自己。一旦导出时重新生成，所有关联都会断开，一切看起来都是新的。"],
    coords: ["地图转换如何为 IFC 模型定位", "模型在 0, 0, 0 处导出，偏离了自己的地块。IfcMapConversion 把它带到测量点，此处为 E 292082.40，N 5630531.30。"],
    severity: ["许多小警告与一个结构性错误", "带警告的门窗不影响模型使用。只要有一个楼层脱离结构，这个文件就不适合发送。"],
    lighten: ["更轻的 IFC：去掉没人要的内容", "144 件家具和 49 扇门离开模型。结构和围护保留下来，接收方打开的文件更轻。"],
    wallpset: ["IFC 文件对一面墙了解多少", "一面外墙带着自己的属性走出建筑。IsExternal 和 LoadBearing 来自它的类型，FireRating 则不存在。"],
  },
  stills: {
    'ifc-export-missing-walls': ["楼层分开的办公楼，01 层的墙体消失，标签写着 IfcWall", "一个楼层的 21 面墙在导出时丢失。如果不按类统计，很容易漏看。"],
    'ifc-model-far-from-plot': ["办公楼远离标示其地块的绿色轮廓", "模型本身完整，但写入时原点有误，因此离所属地块很远。"],
    'ifc-storey-building-element-proxy': ["办公楼顶层呈单一灰色，标签为 IfcBuildingElementProxy", "几何还在，类却没有了：作为 IfcBuildingElementProxy，这一层不会进入清单，也不受规则检查。"],
    'ifc-structural-error-storey': ["一个红色楼层从办公楼中移出，标签为 IfcRelAggregates", "IfcRelAggregates 关系断裂，整个楼层脱离了建筑。这一个错误比一百个空名称更严重。"],
    'ifc-duplicate-globalid-two-desks': ["首层中两张桌子升起，共用一个 GlobalId，橙色 BCF 批注同时连向两者", "两张桌子一个 GlobalId：批注无法分辨写的是哪一张。"],
    'ifc-spatial-structure-four-storeys': ["办公楼分成四个楼层，标签为楼层 00 至楼层 03", "IFC 文件的空间结构：每个构件属于一个楼层，楼层隶属于建筑。"],
    'ifc-desks-in-wrong-storey': ["办公楼 01 层出现红色家具，02 层则是空的", "这 36 件家具是为 02 层建模的，却归在 01 层。两个楼层的工程量都不对。"],
    'ifc-wall-property-set-fire-rating-missing': ["建筑前的一面外墙和信息卡：IsExternal TRUE，LoadBearing TRUE，FireRating 缺失", "两个值通过类型传到墙上。墙和类型里都没有耐火等级，消防检查因此无值可读。"],
    'ifc-revisions-stable-globalids': ["同一办公楼的两个版本，窗与窗之间以绿线相连", "GlobalId 稳定时，每扇窗在下一版本中都能被认出，批注和对比依然有效。"],
    'ifc-revisions-changed-globalids': ["同一办公楼的两个版本，窗与窗之间的连线变红并断开", "GlobalId 更换后什么都认不出：对比结果会显示全部删除、全部新增。"],
    'ifc-classes-sorted-office-building': ["办公楼按类分成六组：窗、墙、家具、楼板、门和梯段，各标有数量", "537 个构件按 IFC 类排列。筛选、清单和脚本读取的正是这种结构。"],
    'ifc-export-structure-only-lighter': ["按楼层分开的办公楼，没有家具和门，只剩结构和围护", "去掉 144 件家具和 49 扇门后剩下的部分：足够用于结构协调，需要加载的对象少得多。"],
    'ifc-health-score-small-warnings': ["四个楼层的门窗都呈琥珀色的办公楼", "琥珀色表示带有小警告的构件，例如名称为空。它们会拉低分数，但模型仍然可用。"],
  },
  ads: {
    'ad-health': ["Health Score：先修什么", "一个分数表示模型健康状况，并列出背后的规则。"],
    'ad-clash': ["模型之间的碰撞检测", "专业之间的碰撞，已分组并可直接分配。"],
    'ad-bcf': ["一键把碰撞导出为 BCF", "以 BCF 导出问题，每个问题附带显示它的视图。"],
    'ad-ids': ["在浏览器中做 IDS 检查", "在浏览器中按客户的 IDS 检查模型。"],
    'ad-mep': ["每根风管和水管，都在浏览器里", "检查机电模型中缺失的系统和类型。"],
    'ad-bridge': ["31 公里长的桥梁模型，在浏览器中打开", "IFC 4.3 基础设施模型，与建筑一样检查。"],
    'ad-files': ["拖入 ZIP，得到整洁的 CDE", "拖入 ZIP，即得文件夹、预览和分配。"],
    'ad-roles': ["审阅者免费", "基于模板的角色，用简明语言说明。"],
    'ad-tender': ["招标条款，对照模型核查", "每条招标要求及其来源和证据。"],
    'ad-brand': ["每份报告都带你的品牌", "每份报告上都有您的标志和颜色。"],
  },
})
