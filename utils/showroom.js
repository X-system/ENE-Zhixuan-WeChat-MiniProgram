const { machines, industries } = require('./data')
const series = [
  { id: 'EA', label: '单缸注塑机', signature: 'EA', name: 'EA 单缸系列', eyebrow: 'ENE · EA SERIES', title: '免烘干\n注塑才简单', subtitle: '精密高速单缸注塑机', hero: '/assets/technical-native/machine-ea.jpg', image: '/assets/images/company-ea-overview.jpg', modelCaption: '画面机型 EA 168', count: 5, range: '1180–2880', structure: '单缸', feature: '/assets/images/company-ea-mechanism.jpg', featureTitle: '力量，有序传递。', featureText: '走近单缸射台，了解从驱动到注射的机械结构。' },
  { id: 'MA', label: '双缸注塑机', signature: 'MA', name: 'MA 双缸系列', eyebrow: 'ENE · MA SERIES', title: '双缸协同\n从容成型', subtitle: '精密高速双缸注塑机', hero: '/assets/technical-native/machine-ma.jpg', image: '/assets/images/company-ma-overview.jpg', modelCaption: '画面机型 MA 138', count: 11, range: '1180–11800', structure: '双缸', feature: '/assets/images/company-ma-mechanism.jpg', featureTitle: '结构之中，自有秩序。', featureText: '双缸注射结构与射台布局，用真实细节呈现。' },
  { id: 'FE', label: '电动机', signature: 'FE', name: '电动机系列', eyebrow: 'ENE · FE SERIES', title: '新的篇章\n敬请期待', subtitle: '更多产品信息，即将呈现', hero: '', image: '', modelCaption: '', count: 0, range: '', structure: '', feature: '' },
  { id: 'INDUSTRY', label: '专用系列', signature: '行业机', name: '行业机', eyebrow: 'ENE · 行业机', title: '专注行业\n按需成型', subtitle: '行业专用设备', hero: '', image: '', modelCaption: '', count: 0, range: '', structure: '', feature: '' }
]
const parts = [
  { id: 'injection', category: '注射系统', name: '单缸射台', subtitle: '看见驱动与注射的连接', image: '/assets/images/company-ea-mechanism.jpg', series: 'EA 系列', description: '从整体布局到连接细节，了解单缸射台结构。实际部件需结合设备型号、出厂配置与工况确认。' },
  { id: 'twin', category: '注射系统', name: '双缸注射单元', subtitle: '双缸结构，一目了然', image: '/assets/images/company-ma-mechanism.jpg', series: 'MA 系列', description: '双缸注射单元与射台布局展示。不同吨位的尺寸与配置存在差异，请按实际设备匹配。' },
  { id: 'barrel', category: '塑化部件', name: '螺杆与料筒', subtitle: '从材料开始，匹配成型需求', image: '/assets/showroom/screw-barrel.jpg', series: '按机型匹配', description: '图中展示料筒及注射单元外部结构。螺杆规格与材料需求有关，选机时可查看各型号提供的螺杆选项。' },
  { id: 'toggle', category: '锁模机构', name: '机铰机构', subtitle: '走近锁模系统的机械细节', image: '/assets/showroom/toggle.jpg', series: '按机型匹配', description: '连接、支撑与传动，组成锁模系统的机械结构。配件适配需核对设备型号与出厂编号。' }
]
function modelsFor(id) {
  return machines.filter(m => m.series === id).map(m => Object.assign({}, m, {
    forceValue: m.force.replace(/\s*kN/i, ''),
    screwRange: m.screws[0][0] + '–' + m.screws[m.screws.length - 1][0],
    displaySeries: id === 'EA' ? '单缸' : '双缸'
  }))
}
const applications = industries.map((item, index) => ({ id: item[1], name: item[0], image: '/assets/images/industry-' + item[1] + '.jpg', index: String(index + 1).padStart(2, '0') }))
module.exports = { series, parts, modelsFor, applications }
