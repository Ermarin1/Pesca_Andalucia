# Pesca Andalucía

Guía para pescar desde la orilla en la costa andaluza, de Ayamonte a Pulpí. Para cada zona, pez y hora da una nota según la marea, la luz, las olas, el viento, el agua, la presión y la luna.

Funciona en el navegador, en ordenador y en móvil. En el móvil se puede añadir a la pantalla de inicio. Sin cobertura enseña lo último que cargó.

## Antes de fiarte

- La nota es orientativa: no asegura capturas ni que el sitio sea seguro ese día.
- Los horarios y las normas cambian cada año. Mandan los carteles y el bando del ayuntamiento.
- De Estepona a Almería la marea la calcula la app y no es oficial. No sirve para navegar.
- El diario y tus puntos se guardan solo en tu navegador.

## De dónde salen los datos

- Previsión y oleaje: [Open-Meteo](https://open-meteo.com/)
- Mareas: Instituto Hidrográfico de la Marina
- Fondo: EMODnet Bathymetry
- Mapas: Instituto Geográfico Nacional y OpenStreetMap
- Boyas: Puertos del Estado
- Fotos: datos Copernicus Sentinel, servidos por Microsoft Planetary Computer
- Horarios y zonas protegidas: el enlace de cada uno está en la pestaña «Normas»

Usa [Leaflet](https://leafletjs.com/) y la letra Gabarito, cada uno con su licencia en su carpeta.

## Pruebas

`node pruebas/prueba.js`, o con `--red` para comprobar también los servicios de datos.
