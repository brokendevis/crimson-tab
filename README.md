# Crimson Tab

Настраиваемая новая вкладка Firefox с веб-поиском, группами ссылок, обоями и цитатой. С версии 0.1.2 она также может быть домашней страницей.

![Crimson Tab с цитатой Hack The Planet](docs/crimson-tab.webp)

## Установка

Для настольного Firefox 142 и новее. [Скачайте Crimson Tab 0.1.2 (.xpi)](https://raw.githubusercontent.com/brokendevis/crimson-tab/main/release/crimson-tab-0.1.2.xpi), откройте `about:addons` → ⚙️ → **Установить дополнение из файла** и выберите скачанный файл. Откройте новую вкладку через `Ctrl+T`.

## Сборка

Node.js 24 и pnpm 11.

```sh
pnpm install --frozen-lockfile
pnpm package
```
