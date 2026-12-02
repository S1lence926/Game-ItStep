# Через границы

React-приложение для поиска кратчайшего сухопутного маршрута между странами.

## Вариант
Вариант 1.

- Стартовая страна: `KAZ` — Казахстан.
- Страница `/nearby`: ползунок 1–6 и отображение стран в пределах выбранного числа сухопутных границ.

## Журнал разведки данных

Анализ выполнен Node.js по `world-countries@5.1.0`.

1. Несимметричные границы:
   - `LKA -> IND`, но в записи Индии нет обратной границы с Шри-Ланкой.
2. Страны с несколькими столицами в поле `capital`:
   - `BES`: Kralendijk, Oranjestad, The Bottom;
   - `ZAF`: Pretoria, Bloemfontein, Cape Town.
3. Для варианта 1 стартовую страну `KAZ` проверяют через Википедию при открытии `/country/KAZ`; название и тип статьи записываются в данные ответа и кешируются в памяти.

Код поиска несимметричных границ и множественных столиц:

```js
const codes = new Set(countries.map((country) => country.cca3));

const asymmetric = countries.flatMap((country) =>
  (country.borders || [])
    .filter((border) => codes.has(border))
    .flatMap((border) => {
      const neighbor = countries.find((item) => item.cca3 === border);
      return !(neighbor.borders || []).includes(country.cca3)
        ? [{ from: country.cca3, to: border }]
        : [];
    }),
);

const multipleCapitals = countries
  .filter((country) => Array.isArray(country.capital) && country.capital.length > 1)
  .map((country) => ({
    cca3: country.cca3,
    capital: country.capital,
  }));
```

## Запуск

```powershell
npm install
npm run dev
npm run test:run
npm run build
```

Маршруты приложения:

- `/` — выбор страны и начало игры;
- `/play` — игровый процесс;
- `/history` — история и лучший результат;
- `/nearby` — вариант 1;
- `/country/:code` — справка о стране.

Данные загружаются через CDN один раз за сессию. Справки Википедии кешируются в `Map`.
