import * as migration_20261111_152106_init_schema from './20261111_152106_init_schema';
import * as migration_20261116_055316_etapa2_ingesta_telemetry from './20261116_055316_etapa2_ingesta_telemetry';
import * as migration_20261116_061253_etapas_3_4_5_soc_collections from './20261116_061253_etapas_3_4_5_soc_collections';

export const migrations = [
  {
    up: migration_20261111_152106_init_schema.up,
    down: migration_20261111_152106_init_schema.down,
    name: '20261111_152106_init_schema',
  },
  {
    up: migration_20261116_055316_etapa2_ingesta_telemetry.up,
    down: migration_20261116_055316_etapa2_ingesta_telemetry.down,
    name: '20261116_055316_etapa2_ingesta_telemetry',
  },
  {
    up: migration_20261116_061253_etapas_3_4_5_soc_collections.up,
    down: migration_20261116_061253_etapas_3_4_5_soc_collections.down,
    name: '20261116_061253_etapas_3_4_5_soc_collections'
  },
];
