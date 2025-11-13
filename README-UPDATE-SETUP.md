# Настройка системы обновлений для navigator-parser.js

## Шаги настройки:

### 1. Создайте GitHub репозиторий

```bash
# Инициализируйте git в папке проекта
git init
git add navigator-parser.js latest.json
git commit -m "Initial commit: Navigator Parser with update system"

# Создайте репозиторий на GitHub (через веб-интерфейс или GitHub CLI)
# Название: DataParserNavigation (или любое другое)
# Тип: Private (рекомендуется) или Public

# Добавьте remote и загрузите файлы
git remote add origin https://github.com/your-username/DataParserNavigation.git
git branch -M main
git push -u origin main
```

### 2. Настройте UPDATE_CONFIG в navigator-parser.js

В файле `navigator-parser.js` найдите строки 133-139 и укажите ваши URL:

```javascript
const UPDATE_CONFIG = {
  infoUrl: 'https://raw.githubusercontent.com/your-username/DataParserNavigation/main/latest.json',
  downloadUrl: 'https://raw.githubusercontent.com/your-username/DataParserNavigation/main/navigator-parser.user.js',
  autoCheck: false, // установите true для автоматической проверки при запуске
  autoCheckIntervalMs: 6 * 60 * 60 * 1000, // проверка каждые 6 часов
  reloadAfterInstall: false
};
```

**Важно:** Замените `your-username` на ваш реальный GitHub username!

### 3. Формат манифеста latest.json

Файл `latest.json` должен содержать:

```json
{
  "version": "4.0",
  "downloadUrl": "https://raw.githubusercontent.com/your-username/DataParserNavigation/main/navigator-parser.user.js",
  "notes": "Описание обновления или changelog"
}
```

**Поля манифеста:**
- `version` (обязательно) - версия скрипта (например, "4.0", "4.1")
- `downloadUrl` (опционально) - прямая ссылка на .user.js файл
- `notes` (опционально) - описание изменений

### 4. Обновление версии

При выпуске новой версии:

1. Обновите `APP_VERSION` в navigator-parser.js (строка 132)
2. Обновите `@version` в заголовке скрипта (строка 4)
3. Обновите `latest.json` с новой версией
4. Закоммитьте и запушьте изменения:

```bash
git add navigator-parser.js latest.json
git commit -m "Update to version 4.1"
git push
```

### 5. Альтернативные хостинги

Вместо GitHub можно использовать:
- **GitHub Gist**: `https://gist.githubusercontent.com/username/gist-id/raw/latest.json`
- **GitLab**: `https://gitlab.com/username/repo/-/raw/main/latest.json`
- **Любой другой хостинг**, который отдает JSON с правильными заголовками

### 6. Проверка работы

После настройки:
1. Откройте скрипт в браузере
2. В футере должна появиться кнопка "Запросить обновление"
3. Нажмите на неё - должна произойти проверка версии
4. Если версия в манифесте выше текущей, появится уведомление об обновлении

## Примечания

- Для приватных репозиториев используйте GitHub Personal Access Token в URL (не рекомендуется для публичных скриптов)
- Убедитесь, что файлы доступны по прямым ссылкам (raw.githubusercontent.com для GitHub)
- Версия должна быть в формате, который понимает функция `compareVersions` (например, "4.0", "4.1", "4.0.1")

