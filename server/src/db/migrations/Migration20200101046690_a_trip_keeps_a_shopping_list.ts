import { engineDdl } from '../migration-utils';
import { Migration } from '@mikro-orm/migrations';

/**
 * Adds a trip-scoped shopping checklist (`shopping_items`) under the Lists
 * addon. Items carry a quantity, optional category and note, check state,
 * display order, and an optional link to a created Costs/Budget expense
 * (`budget_item_id`, cleared via ON DELETE SET NULL when the expense goes).
 */
export class Migration20200101046690_a_trip_keeps_a_shopping_list extends Migration {
  override name = 'Migration20200101046690_a_trip_keeps_a_shopping_list';

  override up(): void {
    engineDdl(this, {
      sqlite: [
        `CREATE TABLE shopping_items (
          id INTEGER PRIMARY KEY,
          trip_id INTEGER NOT NULL REFERENCES trips(id) ON DELETE CASCADE,
          name TEXT NOT NULL,
          quantity INTEGER NOT NULL DEFAULT 1,
          category TEXT,
          note TEXT,
          checked INTEGER NOT NULL DEFAULT 0,
          budget_item_id INTEGER REFERENCES budget_items(id) ON DELETE SET NULL,
          sort_order INTEGER NOT NULL DEFAULT 0,
          created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
          updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
        )`,
        'CREATE INDEX idx_shopping_items_trip_id ON shopping_items(trip_id)',
        'CREATE INDEX idx_shopping_items_budget_item_id ON shopping_items(budget_item_id)',
      ],
      postgres: [
        'create table "shopping_items" ("id" bigserial primary key, "trip_id" bigint not null, "name" text not null, "quantity" bigint not null default 1, "category" text null, "note" text null, "checked" bigint not null default 0, "budget_item_id" bigint null, "sort_order" bigint not null default 0, "created_at" text null default to_char((CURRENT_TIMESTAMP AT TIME ZONE \'UTC\'), \'YYYY-MM-DD HH24:MI:SS\'), "updated_at" text null default to_char((CURRENT_TIMESTAMP AT TIME ZONE \'UTC\'), \'YYYY-MM-DD HH24:MI:SS\'))',
        'create index "idx_shopping_items_trip_id" on "shopping_items" ("trip_id")',
        'create index "idx_shopping_items_budget_item_id" on "shopping_items" ("budget_item_id")',
        'alter table "shopping_items" add constraint "shopping_items_trip_id_foreign" foreign key ("trip_id") references "trips" ("id") on delete cascade',
        'alter table "shopping_items" add constraint "shopping_items_budget_item_id_foreign" foreign key ("budget_item_id") references "budget_items" ("id") on delete set null',
      ],
    });
  }
}
