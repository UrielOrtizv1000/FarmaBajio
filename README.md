# FarmaBajío

## Antes de empezar

1. Inicia Docker Desktop con Compose v2. Para la parte III también necesitas Python 3. MongoDB y `mongosh` se ejecutan dentro de los contenedores.
2. Si ya descargaste el proyecto, abre una terminal en la carpeta `FarmaBajio`. Si no, usa Git para descargarlo:

```sh
git clone https://github.com/UrielOrtizv1000/FarmaBajio.git
cd FarmaBajio
```

3. Ejecuta los comandos desde esa carpeta, uno a la vez. Cada `compose.yaml` levanta un entorno independiente. Los scripts generan sus propios datos de prueba.

## II · Recetas

1. Inicia MongoDB y comprueba que responda. Si todavía está arrancando, repite el segundo comando hasta ver `ok: 1`.

```sh
docker compose -p recetas01 -f II/compose.yaml up -d
docker compose -p recetas01 -f II/compose.yaml exec -T mongo mongosh --quiet --eval "db.runCommand({ping:1})"
```

2. Ejecuta el script de validación y carga:

```sh
docker compose -p recetas01 -f II/compose.yaml exec -T mongo mongosh --quiet /recetas.js
```

Los tres errores `121` son esperados: MongoDB rechazó las recetas incompletas. Después de cargar 10,000 recetas, compara `docs` antes y después del índice. La búsqueda de P42 devuelve 10 recetas en ambos casos.

Para repetir la carga sin borrar datos, cambia `recetas01` por `recetas02` en los tres comandos.

## III · Replicación

Ejecuta el script y espera a que termine. En Windows puedes usar `py` en lugar de `python`.

```sh
python III/replica.py
```

El script inicia tres servidores, guarda tres recetas y compara las copias. Busca `Identical documents: 3`. Después apaga el primario de prueba y lo vuelve a encender. Compara los estados inicial y final: `Writable primary` indica quién tomó su lugar y `elapsed` muestra el tiempo en segundos.

## IV · Ventas

1. Inicia los dos shards, el servidor de configuración y el router. Espera a que termine el primer comando y comprueba que los cuatro aparezcan como `healthy`.

```sh
docker compose -f IV/compose.yaml up -d --wait
docker compose -f IV/compose.yaml ps
```

2. Ejecuta `ventas.js` en el router:

```sh
docker compose -f IV/compose.yaml exec -T router mongosh --quiet /ventas.js
```

Comprueba que las ventas de `shard1` y `shard2` sumen 50,000. En las últimas dos líneas revisa `shards`: la búsqueda del folio 42 consulta uno y la de Aguascalientes consulta ambos.

## Al terminar

Para detener los contenedores sin borrar los datos, ejecuta solo las líneas de las partes que usaste. Si cambiaste `recetas01`, usa el mismo nombre aquí.

```sh
docker compose -p recetas01 -f II/compose.yaml stop
docker compose -f III/compose.yaml stop
docker compose -f IV/compose.yaml stop
```
