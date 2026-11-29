// Electron-оболочка ByAzen: окно, меню, хранение профиля и разрешение на микрофон.
const { app, BrowserWindow, Menu, shell, session, systemPreferences } = require('electron')
const path = require('node:path')
const fs = require('node:fs')

const isDev = !app.isPackaged
const DEV_URL = process.env.BYAZEN_DEV_URL || 'http://localhost:5173'

function storePath() {
  return path.join(app.getPath('userData'), 'byazen-store.json')
}

function readStore() {
  try {
    return JSON.parse(fs.readFileSync(storePath(), 'utf8'))
  } catch {
    return {}
  }
}

function writeStore(data) {
  try {
    fs.mkdirSync(path.dirname(storePath()), { recursive: true })
    fs.writeFileSync(storePath(), JSON.stringify(data, null, 2), 'utf8')
    return true
  } catch {
    return false
  }
}

// Хранилище профиля доступно странице через preload-мост window.byazen
function registerStoreBridge() {
  const { ipcMain } = require('electron')
  ipcMain.handle('byazen:load', () => readStore())
  ipcMain.handle('byazen:save', (_event, data) => writeStore(data))
}

function createWindow() {
  const win = new BrowserWindow({
    width: 1440,
    height: 900,
    minWidth: 980,
    minHeight: 640,
    backgroundColor: '#07060d',
    show: false,
    title: 'ByAzen',
    icon: path.join(__dirname, '..', 'build', 'icon.png'),
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
      spellcheck: false,
    },
  })

  win.once('ready-to-show', () => win.show())

  // Внешние ссылки — в системный браузер, а не внутри приложения.
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:/i.test(url)) shell.openExternal(url)
    return { action: 'deny' }
  })
  win.webContents.on('will-navigate', (event, url) => {
    const target = isDev ? DEV_URL : 'file://'
    if (!url.startsWith(target)) {
      event.preventDefault()
      if (/^https?:/i.test(url)) shell.openExternal(url)
    }
  })

  // Разрешаем только микрофон — это нужно голосовым каналам.
  session.defaultSession.setPermissionRequestHandler((_webContents, permission, callback) => {
    callback(permission === 'media' || permission === 'clipboard-sanitized-write')
  })

  if (process.platform === 'darwin') {
    systemPreferences.askForMediaAccess?.('microphone').catch(() => {})
  }

  if (isDev) {
    win.loadURL(DEV_URL)
  } else {
    win.loadFile(path.join(__dirname, '..', 'dist', 'index.html'))
  }
  return win
}

const gotLock = app.requestSingleInstanceLock()
if (!gotLock) {
  app.quit()
} else {
  app.on('second-instance', () => {
    const [win] = BrowserWindow.getAllWindows()
    if (win) {
      if (win.isMinimized()) win.restore()
      win.focus()
    }
  })

  app.whenReady().then(() => {
    registerStoreBridge()
    Menu.setApplicationMenu(null)
    createWindow()
    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) createWindow()
    })
  })

  app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') app.quit()
  })
}
