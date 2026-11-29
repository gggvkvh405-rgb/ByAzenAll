// Мост между страницей и Electron: только загрузка/сохранение профиля.
const { contextBridge, ipcRenderer } = require('electron')

contextBridge.exposeInMainWorld('byazen', {
  isDesktop: true,
  platform: process.platform,
  load: () => ipcRenderer.invoke('byazen:load'),
  save: (data) => ipcRenderer.invoke('byazen:save', data),
})
