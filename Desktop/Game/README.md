# Через границы

React-приложение для поиска кратчайшего сухопутного маршрута между странами.

## Вариант

Номер варианта уточняется позже; в таблице задания стартовый вариант зависит от номера в журнале.

## Журнал разведки данных

Анализ выполнен Node.js по `world-countries@5.1.0`.

1. Несимметричные границы:
   - `LKA -> IND`, но в записи Индии нет обратной границы с Шри-Ланкой.
2. Страны с несколькими столицами в поле `capital`:
   - `BES`: Kralendijk, Oranjestad, The Bottom;
   - `ZAF`: Pretoria, Bloemfontein, Cape Town.
3. Страна маршрута задания дня пока не определена, поэтому проверка названия Википедии будет выполнена после выбора варианта.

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
