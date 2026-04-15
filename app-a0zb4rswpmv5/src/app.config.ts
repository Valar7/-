const pages = [
  'pages/tasks/index',
  'pages/shop/index',
  'pages/records/index',
  'pages/profile/index',
  'pages/login/index',
  'pages/create-task/index',
  'pages/edit-task/index',
  'pages/help/index'
]

export default defineAppConfig({
  pages,
  tabBar: {
    color: '#8B7355',
    selectedColor: '#D97706',
    backgroundColor: '#FAF5F0',
    borderStyle: 'white',
    list: [
      {
        pagePath: 'pages/tasks/index',
        text: '委托',
        iconPath: './assets/icons/tasks_unselected.png',
        selectedIconPath: './assets/icons/tasks_selected.png'
      },
      {
        pagePath: 'pages/shop/index',
        text: '商店',
        iconPath: './assets/icons/shop_unselected.png',
        selectedIconPath: './assets/icons/shop_selected.png'
      },
      {
        pagePath: 'pages/records/index',
        text: '历程',
        iconPath: './assets/icons/records_unselected.png',
        selectedIconPath: './assets/icons/records_selected.png'
      }
    ]
  },
  window: {
    backgroundTextStyle: 'dark',
    navigationBarBackgroundColor: '#D97706',
    navigationBarTitleText: '冒险者委托板',
    navigationBarTextStyle: 'white'
  }
})
