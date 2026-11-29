PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS admin_users (
 id TEXT PRIMARY KEY, email TEXT NOT NULL UNIQUE COLLATE NOCASE, password_hash TEXT NOT NULL, password_salt TEXT NOT NULL,
 role TEXT NOT NULL DEFAULT 'owner' CHECK(role IN ('owner','manager','staff')), is_active INTEGER NOT NULL DEFAULT 1 CHECK(is_active IN (0,1)),
 created_at TEXT NOT NULL DEFAULT(strftime('%Y-%m-%dT%H:%M:%fZ','now')), last_login_at TEXT
);
CREATE TABLE IF NOT EXISTS admin_sessions (
 id TEXT PRIMARY KEY, admin_user_id TEXT NOT NULL REFERENCES admin_users(id) ON DELETE CASCADE, token_hash TEXT NOT NULL UNIQUE,
 csrf_hash TEXT NOT NULL, expires_at TEXT NOT NULL, created_at TEXT NOT NULL DEFAULT(strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE INDEX IF NOT EXISTS idx_admin_sessions_expiry ON admin_sessions(expires_at);
CREATE TABLE IF NOT EXISTS login_attempts (
 id TEXT PRIMARY KEY, email_key TEXT NOT NULL, ip_key TEXT NOT NULL, succeeded INTEGER NOT NULL DEFAULT 0,
 created_at TEXT NOT NULL DEFAULT(strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE INDEX IF NOT EXISTS idx_login_attempts_lookup ON login_attempts(email_key,ip_key,created_at);
CREATE TABLE IF NOT EXISTS customers (
 id TEXT PRIMARY KEY, full_name TEXT NOT NULL, phone TEXT NOT NULL UNIQUE, email TEXT,
 created_at TEXT NOT NULL DEFAULT(strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE TABLE IF NOT EXISTS products (
 id TEXT PRIMARY KEY, name TEXT NOT NULL, slug TEXT NOT NULL UNIQUE, description TEXT NOT NULL DEFAULT '',
 category TEXT NOT NULL DEFAULT 'Pishori Rice', image_key TEXT, image_url TEXT,
 is_published INTEGER NOT NULL DEFAULT 0 CHECK(is_published IN (0,1)), sort_order INTEGER NOT NULL DEFAULT 0,
 created_at TEXT NOT NULL DEFAULT(strftime('%Y-%m-%dT%H:%M:%fZ','now')), updated_at TEXT NOT NULL DEFAULT(strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE TABLE IF NOT EXISTS product_variants (
 id TEXT PRIMARY KEY, product_id TEXT NOT NULL REFERENCES products(id) ON DELETE CASCADE, pack_label TEXT NOT NULL,
 price_minor INTEGER NOT NULL CHECK(price_minor>0), stock INTEGER NOT NULL DEFAULT 0 CHECK(stock>=0),
 is_active INTEGER NOT NULL DEFAULT 1 CHECK(is_active IN (0,1)), sku TEXT UNIQUE,
 created_at TEXT NOT NULL DEFAULT(strftime('%Y-%m-%dT%H:%M:%fZ','now')), UNIQUE(product_id,pack_label)
);
CREATE INDEX IF NOT EXISTS idx_variants_product ON product_variants(product_id);
CREATE TABLE IF NOT EXISTS inventory_movements (
 id TEXT PRIMARY KEY, variant_id TEXT NOT NULL REFERENCES product_variants(id), quantity_delta INTEGER NOT NULL,
 reason TEXT NOT NULL, reference_id TEXT, created_by TEXT REFERENCES admin_users(id),
 created_at TEXT NOT NULL DEFAULT(strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE TABLE IF NOT EXISTS orders (
 id TEXT PRIMARY KEY, order_number TEXT NOT NULL UNIQUE, customer_id TEXT NOT NULL REFERENCES customers(id),
 status TEXT NOT NULL DEFAULT 'pending_confirmation' CHECK(status IN ('pending_confirmation','confirmed','processing','ready_for_collection','out_for_delivery','completed','cancelled')),
 fulfillment_method TEXT NOT NULL CHECK(fulfillment_method IN ('collection','delivery')), delivery_address TEXT, customer_notes TEXT,
 subtotal_minor INTEGER NOT NULL CHECK(subtotal_minor>=0), delivery_fee_minor INTEGER, total_minor INTEGER NOT NULL CHECK(total_minor>=0),
 payment_status TEXT NOT NULL DEFAULT 'unpaid' CHECK(payment_status IN ('unpaid','pending','paid','failed','refunded')),
 created_at TEXT NOT NULL DEFAULT(strftime('%Y-%m-%dT%H:%M:%fZ','now')), updated_at TEXT NOT NULL DEFAULT(strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE INDEX IF NOT EXISTS idx_orders_created ON orders(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_orders_status ON orders(status);
CREATE TABLE IF NOT EXISTS order_items (
 id TEXT PRIMARY KEY, order_id TEXT NOT NULL REFERENCES orders(id) ON DELETE CASCADE, variant_id TEXT NOT NULL REFERENCES product_variants(id),
 product_name_snapshot TEXT NOT NULL, pack_label_snapshot TEXT NOT NULL, unit_price_minor INTEGER NOT NULL CHECK(unit_price_minor>0),
 quantity INTEGER NOT NULL CHECK(quantity BETWEEN 1 AND 99), line_total_minor INTEGER NOT NULL CHECK(line_total_minor>=0)
);
CREATE INDEX IF NOT EXISTS idx_order_items_order ON order_items(order_id);
CREATE TRIGGER IF NOT EXISTS order_item_reserve_stock BEFORE INSERT ON order_items BEGIN
 SELECT CASE WHEN COALESCE((SELECT stock FROM product_variants WHERE id=NEW.variant_id AND is_active=1),-1)<NEW.quantity THEN RAISE(ABORT,'INSUFFICIENT_STOCK') END;
END;
CREATE TRIGGER IF NOT EXISTS order_item_decrement_stock AFTER INSERT ON order_items BEGIN
 UPDATE product_variants SET stock=stock-NEW.quantity WHERE id=NEW.variant_id;
 INSERT INTO inventory_movements(id,variant_id,quantity_delta,reason,reference_id)
 VALUES(lower(hex(randomblob(16))),NEW.variant_id,-NEW.quantity,'order_reservation',NEW.order_id);
END;
CREATE TRIGGER IF NOT EXISTS cancelled_order_restore_stock AFTER UPDATE OF status ON orders
WHEN NEW.status='cancelled' AND OLD.status<>'cancelled' BEGIN
 UPDATE product_variants SET stock=stock+(SELECT quantity FROM order_items WHERE order_id=NEW.id AND variant_id=product_variants.id)
 WHERE id IN(SELECT variant_id FROM order_items WHERE order_id=NEW.id);
 INSERT INTO inventory_movements(id,variant_id,quantity_delta,reason,reference_id)
 SELECT lower(hex(randomblob(16))),variant_id,quantity,'order_cancelled',NEW.id FROM order_items WHERE order_id=NEW.id;
END;
CREATE TABLE IF NOT EXISTS payment_attempts (
 id TEXT PRIMARY KEY, order_id TEXT NOT NULL REFERENCES orders(id), provider TEXT NOT NULL DEFAULT 'daraja',
 merchant_request_id TEXT, checkout_request_id TEXT UNIQUE, amount_minor INTEGER NOT NULL, phone TEXT NOT NULL,
 status TEXT NOT NULL DEFAULT 'initiated' CHECK(status IN ('initiated','pending','succeeded','failed')),
 provider_receipt TEXT, provider_result_code TEXT,
 created_at TEXT NOT NULL DEFAULT(strftime('%Y-%m-%dT%H:%M:%fZ','now')), updated_at TEXT NOT NULL DEFAULT(strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE TABLE IF NOT EXISTS payment_callbacks (
 id TEXT PRIMARY KEY, payment_attempt_id TEXT REFERENCES payment_attempts(id), payload_json TEXT NOT NULL,
 received_at TEXT NOT NULL DEFAULT(strftime('%Y-%m-%dT%H:%M:%fZ','now')), processed_at TEXT
);
CREATE TABLE IF NOT EXISTS store_settings (
 key TEXT PRIMARY KEY, value_json TEXT NOT NULL, updated_at TEXT NOT NULL DEFAULT(strftime('%Y-%m-%dT%H:%M:%fZ','now')),
 updated_by TEXT REFERENCES admin_users(id)
);
CREATE TABLE IF NOT EXISTS audit_logs (
 id TEXT PRIMARY KEY, actor_id TEXT REFERENCES admin_users(id), action TEXT NOT NULL, entity_type TEXT NOT NULL,
 entity_id TEXT, details_json TEXT NOT NULL DEFAULT '{}', created_at TEXT NOT NULL DEFAULT(strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE INDEX IF NOT EXISTS idx_audit_created ON audit_logs(created_at DESC);
CREATE TABLE IF NOT EXISTS reviews (
 id TEXT PRIMARY KEY, customer_id TEXT NOT NULL REFERENCES customers(id), order_id TEXT REFERENCES orders(id),
 rating INTEGER NOT NULL CHECK(rating BETWEEN 1 AND 5), review_text TEXT NOT NULL,
 is_approved INTEGER NOT NULL DEFAULT 0 CHECK(is_approved IN (0,1)),
 created_at TEXT NOT NULL DEFAULT(strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE TABLE IF NOT EXISTS promotions (
 id TEXT PRIMARY KEY, code TEXT NOT NULL UNIQUE COLLATE NOCASE, discount_type TEXT NOT NULL CHECK(discount_type IN ('fixed','percent')),
 discount_value INTEGER NOT NULL CHECK(discount_value>0), starts_at TEXT, ends_at TEXT,
 is_active INTEGER NOT NULL DEFAULT 0 CHECK(is_active IN (0,1)), usage_limit INTEGER, usage_count INTEGER NOT NULL DEFAULT 0
);
