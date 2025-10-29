PRAGMA foreign_keys = ON;

-- Drop tables in reverse order of dependency
DROP TABLE IF EXISTS order_ingredients;
DROP TABLE IF EXISTS orders;
DROP TABLE IF EXISTS ingredient_dependencies;
DROP TABLE IF EXISTS ingredient_incompatibilities;
DROP TABLE IF EXISTS ingredients;
DROP TABLE IF EXISTS sizes;
DROP TABLE IF EXISTS base_dishes;
DROP TABLE IF EXISTS users;

-- Users table
CREATE TABLE users (
    id INTEGER PRIMARY KEY,
    email TEXT NOT NULL UNIQUE,
    name TEXT,
    password_hash TEXT NOT NULL,
    salt TEXT NOT NULL,
    secret TEXT -- For 2FA TOTP secret
);

-- Base Dishes table
CREATE TABLE base_dishes (
    id INTEGER PRIMARY KEY,
    name TEXT NOT NULL UNIQUE
);

-- Sizes table
CREATE TABLE sizes (
    id INTEGER PRIMARY KEY,
    name TEXT NOT NULL UNIQUE,
    price REAL NOT NULL,
    max_ingredients INTEGER NOT NULL
);

-- Ingredients table
CREATE TABLE ingredients (
    id INTEGER PRIMARY KEY,
    name TEXT NOT NULL UNIQUE,
    price REAL NOT NULL,
    initial_availability INTEGER, -- NULL means unlimited availability
    current_availability INTEGER -- NULL means unlimited availability, updated upon order confirmation/cancellation
);

-- Ingredient Incompatibilities table
-- Stores pairs of ingredients that cannot be together
CREATE TABLE ingredient_incompatibilities (
    id1 INTEGER NOT NULL,
    id2 INTEGER NOT NULL,
    PRIMARY KEY (id1, id2),
    FOREIGN KEY (id1) REFERENCES ingredients(id) ON DELETE CASCADE,
    FOREIGN KEY (id2) REFERENCES ingredients(id) ON DELETE CASCADE
);

-- Ingredient Dependencies table
-- Stores which ingredients require others
CREATE TABLE ingredient_dependencies (
    requiring_ingredient_id INTEGER NOT NULL,
    required_ingredient_id INTEGER NOT NULL,
    PRIMARY KEY (requiring_ingredient_id, required_ingredient_id),
    FOREIGN KEY (requiring_ingredient_id) REFERENCES ingredients(id) ON DELETE CASCADE,
    FOREIGN KEY (required_ingredient_id) REFERENCES ingredients(id) ON DELETE CASCADE
);

-- Orders table
-- Stores information about each user's order
CREATE TABLE orders (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER, 
    order_date TEXT NOT NULL, 
    base_dish_id INTEGER NOT NULL,
    size_id INTEGER NOT NULL,
    total_price REAL NOT NULL,
    status TEXT NOT NULL DEFAULT 'confirmed',
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL,
    FOREIGN KEY (base_dish_id) REFERENCES base_dishes(id) ON DELETE RESTRICT,
    FOREIGN KEY (size_id) REFERENCES sizes(id) ON DELETE RESTRICT
);

-- Order Ingredients table
-- Junction table for ingredients in a specific order
CREATE TABLE order_ingredients (
    order_id INTEGER NOT NULL,
    ingredient_id INTEGER NOT NULL,
    PRIMARY KEY (order_id, ingredient_id),
    FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE,
    FOREIGN KEY (ingredient_id) REFERENCES ingredients(id) ON DELETE RESTRICT
);

--DB POPULATION

-- User 1: password_user1
INSERT INTO users (id, email, name, password_hash, salt, secret) VALUES
(1, 'user1@restaurant.com', 'User One', '26771a2bf1ad5d52e1b2fa310d147397d507f8d69f07241f7e5da5c9102d7a43', '21ee4ba66be6b71d35884058afae5524', 'LXBSMDTMSP2I5XFXIYRGFVWSFI');

-- User 2: password_user2
INSERT INTO users (id, email, name, password_hash, salt, secret) VALUES
(2, 'user2@restaurant.com', 'User Two', '84532728b9332db72e8d2bac51a7c0a3fd98a25edaf2b5462fd85b4343929832', '1db6d682692c7463bcdee93e92f2442f', 'LXBSMDTMSP2I5XFXIYRGFVWSFI');

-- User 3: password_user3
INSERT INTO users (id, email, name, password_hash, salt, secret) VALUES
(3, 'user3@restaurant.com', 'User Three', '35bb2389675ebb47651c59713b7bcda8ac348822d5cf3111c9f83dd1e4224aa9', 'dcf809e896c1c8f34907aca822e1b43b', 'LXBSMDTMSP2I5XFXIYRGFVWSFI');

-- User 4: password_user4
INSERT INTO users (id, email, name, password_hash, salt, secret) VALUES
(4, 'user4@restaurant.com', 'User Four', '61393aa03d97101458045bc91bf744a81cbe074d2b337d31affe81986d79f697', 'aeebb2c5372d6e3086c7f3c7dd5666cc', 'LXBSMDTMSP2I5XFXIYRGFVWSFI');

-- User 5: password_user5
INSERT INTO users (id, email, name, password_hash, salt, secret) VALUES
(5, 'user5@restaurant.com', 'User Five', 'a620eabd51670a7fa8268bc569e8fb9ae790c3ac8fefe536f109c9f46fc684bb', '5e7c102e0b8a5ccf00334916e41bdd29', 'LXBSMDTMSP2I5XFXIYRGFVWSFI');

-- Base-dishes
INSERT INTO base_dishes (id, name) VALUES
(1, 'pizza'),
(2, 'pasta'),
(3, 'salad');

-- Sizes
INSERT INTO sizes (id, name, price, max_ingredients) VALUES
(1, 'Small', 5.00, 3),
(2, 'Medium', 7.00, 5),
(3, 'Large', 9.00, 7);

-- Ingredients
INSERT INTO ingredients (id, name, price, initial_availability, current_availability) VALUES
(1, 'mozzarella', 1.00, 3, 3),
(2, 'tomatoes', 0.50, NULL, NULL), -- Unlimited
(3, 'mushrooms', 0.80, 3, 3),
(4, 'ham', 1.20, 2, 2),
(5, 'olives', 0.70, NULL, NULL), -- Unlimited
(6, 'tuna', 1.50, 2, 2),
(7, 'eggs', 1.00, NULL, NULL), -- Unlimited
(8, 'anchovies', 1.50, 1, 1),
(9, 'parmesan', 1.20, NULL, NULL), -- Unlimited
(10, 'carrots', 0.40, NULL, NULL), -- Unlimited
(11, 'potatoes', 0.30, NULL, NULL); -- Unlimited

-- Ingredient_incompatibilities
INSERT INTO ingredient_incompatibilities (id1, id2) VALUES
(7, 3), -- eggs (7) incompatible with mushrooms (3)
(7, 2), -- eggs (7) incompatible with tomatoes (2)
(4, 3), -- ham (4) incompatible with mushrooms (3)
(5, 8); -- olives (5) incompatible with anchovies (8)

-- Ingredient_dependencies
INSERT INTO ingredient_dependencies (requiring_ingredient_id, required_ingredient_id) VALUES
(2, 5), -- tomatoes (2) require olives (5)
(9, 1), -- parmesan (9) requires mozzarella (1)
(1, 2), -- mozzarella (1) requires tomatoes (2)
(6, 5); -- tuna (6) requires olives (5)
