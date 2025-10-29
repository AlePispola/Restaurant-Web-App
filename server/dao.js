'use strict';
const sqlite = require('sqlite3');
const crypto = require('crypto');

// Open the database
const db = new sqlite.Database('restaurant.db', (err) => {
    if (err) {
        console.error('Error opening database:', err.message);
        throw err;
    }
    console.log('Connected to the SQLite database.');

    // Enable Foreign Keys on connection startup
    db.run('PRAGMA foreign_keys = ON;', function (err) {
        if (err) {
            console.error('Error enabling foreign keys:', err.message);
        } else {
            console.log('Foreign Keys are enabled.');
        }
    });
});

// --- USER AUTHENTICATION FUNCTIONS ---

/**
 * Retrieves a user from the database by email and verifies their password.
 * @param {string} email - The user's email (username).
 * @param {string} password - The plain-text password provided by the user.
 * @returns {Promise<object|boolean>} A promise that resolves with the user object if credentials are valid,
 * or false if invalid. Rejects on database error.
 */
exports.getUser = (email, password) => {
    return new Promise((resolve, reject) => {
        const sql = 'SELECT * FROM users WHERE email = ?';
        db.get(sql, [email], (err, row) => {
            if (err) {
                return reject(err);
            }
            if (row === undefined) {
                return resolve(false);
            }

            const user = {
                id: row.id,
                username: row.email,
                name: row.name,
                secret: row.secret
            };

            crypto.scrypt(password, row.salt, 32, (err, hashedPassword) => {
                if (err) return reject(err);

                const passwordHex = Buffer.from(row.password_hash, 'hex');

                if (!crypto.timingSafeEqual(passwordHex, hashedPassword)) {
                    resolve(false);
                } else {
                    resolve(user);
                }
            });
        });
    });
};

/**
 * Retrieves a user by their ID.
 * This function is typically used by Passport's deserializeUser.
 * @param {number} id - The ID of the user.
 * @returns {Promise<object|object>} A promise that resolves with the user object,
 * or an error object if user not found.
 */
exports.getUserById = (id) => {
    return new Promise((resolve, reject) => {
        const sql = 'SELECT id, email, name, secret FROM users WHERE id = ?';
        db.get(sql, [id], (err, row) => {
            if (err) {
                return reject(err);
            }
            if (row === undefined) {
                return resolve({ error: 'User not found.' });
            } else {
                const user = {
                    id: row.id,
                    username: row.email,
                    name: row.name,
                    secret: row.secret
                };
                resolve(user);
            }
        });
    });
};

// --- Restaurant: Functions for Dishes and Sizes ---

/**
 * Retrieves the list of all base dishes from the database.
 * Returns a Promise that resolves with an array of dish objects.
*/
exports.getBaseDishes = () => {
    return new Promise((resolve, reject) => {
        const sql = 'SELECT id, name FROM base_dishes';
        db.all(sql, [], (err, rows) => {
            if (err) {
                return reject(err);
            }
            resolve(rows);
        });
    });
};

/**
 * Retrieves all sizes (with their prices) from the database.
 * Returns a promise that resolves with an array of size objects.
 */
exports.getSizes = () => {
    return new Promise((resolve, reject) => {
        const sql = 'SELECT id, name, price, max_ingredients FROM sizes ORDER BY price ASC';
        db.all(sql, [], (err, rows) => {
            if (err) {
                return reject(err);
            }
            resolve(rows);
        });
    });
};

/**
 * Retrieves all ingredients from the database, including their price and
 * availability status. Returns a Promise that resolves with an array of ingredient objects.
 */
exports.getIngredients = () => {
    return new Promise((resolve, reject) => {
        const sql = 'SELECT id, name, price, current_availability, initial_availability FROM ingredients';
        db.all(sql, [], (err, rows) => {
            if (err) {
                return reject(err);
            }
            resolve(rows);
        });
    });
};

/**
 * Fetches all unique ingredient incompatibility pairs from the database.
 * Returns a Promise that resolves with an array of objects, where each
 * object represents an incompatible pair {id1, id2}.
 */
exports.getIngredientIncompatibilities = () => {
    return new Promise((resolve, reject) => {
        const sql = 'SELECT id1, id2 FROM ingredient_incompatibilities';
        db.all(sql, [], (err, rows) => {
            if (err) {
                return reject(err);
            }
            resolve(rows);
        });
    });
};

/**
 * Fetches all ingredient dependency rules from the database.
 * A dependency means the 'requiring' ingredient needs the 'required' one.
 * Returns a Promise that resolves with an array of dependency objects.
 */
exports.getIngredientDependencies = () => {
    return new Promise((resolve, reject) => {
        const sql = 'SELECT requiring_ingredient_id, required_ingredient_id FROM ingredient_dependencies';
        db.all(sql, [], (err, rows) => {
            if (err) {
                return reject(err);
            }
            resolve(rows);
        });
    });
};

/**
 * Creates a new order in the database within a single transaction.
 * It performs all business rule validations (availability, limits,
 * incompatibilities, dependencies) before committing. If any rule
 * fails, the transaction is rolled back. On success, it inserts
 * the order, links the ingredients, and decrements availability.
 * Returns a promise that resolves with the new order's ID on success.
 */
exports.createOrder = (orderData, userId) => {
    return new Promise(async (resolve, reject) => {
        const { base_dish_id, size_id, ingredients } = orderData;

        // Start Transaction
        db.serialize(() => {
            db.run('BEGIN TRANSACTION;', async function (err) {
                if (err) {
                    return reject({ message: `Database error: ${err.message}` });
                }

                let allIngredientMap = new Map(); 

                try {
                    // 1. Fetch necessary data for validation within the transaction
                    const [baseDish, selectedSize, allIncompatibilities, allDependencies, allIngredientsData] = await Promise.all([
                        new Promise((res, rej) => db.get('SELECT id FROM base_dishes WHERE id = ?', [base_dish_id], (e, r) => e ? rej(e) : res(r))),
                        new Promise((res, rej) => db.get('SELECT id, name, price, max_ingredients FROM sizes WHERE id = ?', [size_id], (e, r) => e ? rej(e) : res(r))),
                        new Promise((res, rej) => db.all('SELECT id1, id2 FROM ingredient_incompatibilities', [], (e, r) => e ? rej(e) : res(r))),
                        new Promise((res, rej) => db.all('SELECT requiring_ingredient_id, required_ingredient_id FROM ingredient_dependencies', [], (e, r) => e ? rej(e) : res(r))),
                        new Promise((res, rej) => db.all('SELECT id, name, price, current_availability FROM ingredients', [], (e, r) => e ? rej(e) : res(r))),
                    ]);

                    // Populate the ingredient map with names
                    allIngredientMap = new Map(allIngredientsData.map(ing => [ing.id, ing]));

                    // Basic existence checks for IDs
                    if (!baseDish) {
                        throw new Error('Invalid base dish ID.');
                    }
                    if (!selectedSize) {
                        throw new Error('Invalid size ID.');
                    }
                    // Aggiunto controllo per max_ingredients - dovrebbe sempre esistere dopo l'UPDATE SQL
                    if (selectedSize.max_ingredients === undefined || selectedSize.max_ingredients === null) {
                        throw new Error('Missing maximum ingredient limit for selected size. Database configuration error.');
                    }

                    // Convert ingredient IDs array to a Set for efficient lookup
                    const ingredientIdsSet = new Set(ingredients);

                    // Validate all provided ingredient IDs actually exist and calculate ingredient total price
                    let ingredientsTotalPrice = 0;
                    for (const ingId of ingredients) {
                        const ing = allIngredientMap.get(ingId);
                        if (!ing) {
                            throw new Error(`Ingredient with ID ${ingId} not found.`);
                        }
                        ingredientsTotalPrice += ing.price;

                        // Check ingredient availability
                        if (ing.current_availability !== null && ing.current_availability < 1) {
                            throw new Error(`Not enough portions of ${ing.name}.`);
                        }
                    }

                    // 2. Business Logic Validations
                    // 2a. Ingredient Limit by Size
                    const ingredientCount = ingredients.length;
                    // MODIFICA QUI: Usa selectedSize.max_ingredients direttamente dal DB
                    const maxIngredients = selectedSize.max_ingredients;

                    if (ingredientCount > maxIngredients) {
                        throw new Error(`Too many ingredients for ${selectedSize.name} size. Maximum allowed: ${maxIngredients}, provided: ${ingredientCount}.`);
                    }

                    // 2b. Incompatibilities Check (nessuna modifica qui)
                    for (const inc of allIncompatibilities) {
                        const id1 = inc.id1;
                        const id2 = inc.id2;
                        if (ingredientIdsSet.has(id1) && ingredientIdsSet.has(id2)) {
                            const name1 = allIngredientMap.has(id1) ? allIngredientMap.get(id1).name : `ID ${id1}`;
                            const name2 = allIngredientMap.has(id2) ? allIngredientMap.get(id2).name : `ID ${id2}`;
                            throw new Error(`Incompatible ingredients found: ${name1} and ${name2}.`);
                        }
                    }

                    // 2c. Dependencies Check (nessuna modifica qui)
                    for (const dep of allDependencies) {
                        const requiringId = dep.requiring_ingredient_id;
                        const requiredId = dep.required_ingredient_id;
                        if (ingredientIdsSet.has(requiringId) && !ingredientIdsSet.has(requiredId)) {
                            const requiringName = allIngredientMap.has(requiringId) ? allIngredientMap.get(requiringId).name : `ID ${requiringId}`;
                            const requiredName = allIngredientMap.has(requiredId) ? allIngredientMap.get(requiredId).name : `ID ${requiredId}`;
                            throw new Error(`Ingredient ${requiringName} requires ${requiredName}, but ${requiredName} is missing.`);
                        }
                    }

                    // 3. Calculate Total Price (nessuna modifica qui)
                    const totalOrderPrice = selectedSize.price + ingredientsTotalPrice;

                    // 4. Insert the Order with 'confirmed' status (nessuna modifica qui)
                    const insertOrderSql = `INSERT INTO orders (user_id, base_dish_id, size_id, order_date, total_price, status) VALUES (?, ?, ?, ?, ?, ?)`;
                    const now = new Date().toISOString();

                    const orderResult = await new Promise((res, rej) => {
                        db.run(insertOrderSql, [userId, base_dish_id, size_id, now, totalOrderPrice, 'confirmed'], function (e) {
                            if (e) return rej(e);
                            res(this.lastID);
                        });
                    });
                    const orderId = orderResult;

                    // 5. Insert Order Ingredients (nessuna modifica qui)
                    for (const ingredientId of ingredients) {
                        await new Promise((res, rej) => {
                            db.run('INSERT INTO order_ingredients (order_id, ingredient_id) VALUES (?, ?)', [orderId, ingredientId], function (e) {
                                if (e) return rej(e);
                                res(null);
                            });
                        });
                    }

                    // 6. Decrement ingredient quantities (nessuna modifica qui)
                    const ingredientsToDecrement = ingredients.filter(id => {
                        const ing = allIngredientMap.get(id);
                        return ing && ing.current_availability !== null;
                    });

                    if (ingredientsToDecrement.length > 0) {
                        const updateIngredientSql = `UPDATE ingredients SET current_availability = current_availability - 1 WHERE id = ?;`;
                        await Promise.all(ingredientsToDecrement.map(ingId => new Promise((res, rej) => {
                            db.run(updateIngredientSql, [ingId], function (updErr) {
                                if (updErr) return rej(updErr);
                                if (this.changes === 0) {
                                    const ingName = allIngredientMap.has(ingId) ? allIngredientMap.get(ingId).name : `ID ${ingId}`;
                                    return rej(new Error(`Failed to decrement availability for ingredient: ${ingName}. It might not exist or its availability changed unexpectedly.`));
                                }
                                res();
                            });
                        })));
                    }

                    // If everything is successful, commit the transaction (nessuna modifica qui)
                    db.run('COMMIT;', function (err) {
                        if (err) return reject({ message: `Commit error: ${err.message}` });
                        resolve({ orderId: orderId, message: 'Order created and confirmed successfully.' });
                    });

                } catch (validationError) {
                    db.run('ROLLBACK;', function (rollbackErr) {
                        if (rollbackErr) {
                            console.error('Rollback error:', rollbackErr.message);
                            return reject({ message: `Order creation failed and rollback error: ${validationError.message} - ${rollbackErr.message}` });
                        }
                        reject({ message: `Order creation failed: ${validationError.message}`, status: 400 });
                    });
                }
            });
        });
    });
};

/**
 * Retrieves all orders for a specific user, including order id and order date.
 * Returns a promise that resolves with an array of order objects each containing an `id` and `order_date`.
 */
exports.getOrdersByUserId = (userId) => {
    return new Promise((resolve, reject) => {
        const sqlOrders = `
            SELECT
                o.id AS id,
                o.order_date
            FROM orders o
            WHERE o.user_id = ?
            ORDER BY o.order_date DESC;
        `;

        db.all(sqlOrders, [userId], (err, orders) => {
            if (err) {
                console.error("Database error retrieving order list:", err);
                return reject({ message: `Database error retrieving order list: ${err.message}`, status: 500 });
            }
            resolve(orders);
        });
    });
};

/**
 * Retrieves details for a single order by its ID, including base dish, size, and ingredients.
 * Reurns a promise that resolves with the order object if found, otherwise undefined.
 */
exports.getOrderDetailsById = (orderId, userId) => { 
    return new Promise(async (resolve, reject) => {
        let sqlOrder = `
            SELECT
                o.id AS id,
                o.user_id,
                o.order_date,
                o.total_price,
                o.status,
                bd.name AS base_dish_name,
                s.name AS size_name,
                s.price AS size_price
            FROM orders o
            JOIN base_dishes bd ON o.base_dish_id = bd.id
            JOIN sizes s ON o.size_id = s.id
            WHERE o.id = ? AND o.user_id = ?;
        `;

        db.get(sqlOrder, [orderId, userId], async (err, order) => {
            if (err) {
                console.error(`Database error retrieving order ${orderId}:`, err);
                return reject({ message: `Database error retrieving order ${orderId}: ${err.message}`, status: 500 });
            }

            if (!order) {
                return resolve(undefined); // Order not found
            }

            try {
                const sqlIngredients = `
                    SELECT
                        i.id AS id,
                        i.name AS name,
                        i.price AS price
                    FROM order_ingredients oi
                    JOIN ingredients i ON oi.ingredient_id = i.id
                    WHERE oi.order_id = ?
                `;
                const ingredients = await new Promise((ingResolve, ingReject) => {
                    db.all(sqlIngredients, [order.id], (ingErr, ingRows) => {
                        if (ingErr) {
                            console.error(`Database error retrieving ingredients for order ${order.id}:`, ingErr);
                            return ingReject({ message: `Database error retrieving ingredients for order ${order.id}: ${ingErr.message}`, status: 500 });
                        }
                        ingResolve(ingRows);
                    });
                });

                resolve({ ...order, ingredients: ingredients });
            } catch (error) {
                console.error("Error fetching ingredients for order details:", error);
                reject(error);
            }
        });
    });
};

/**
 * Restores availability of limited ingredients for a given order.
 * This function is intended to be called within a transaction of the main DB connection.
 * Returns a promise that resolves if restoration is successful.
 */
const restoreLimitedIngredientsAvailability = async (orderId) => {
    // 1. Get all ingredients associated with the order that have limited availability (current_availability IS NOT NULL)
    const getLimitedIngredientsSql = `
        SELECT i.id AS ingredient_id, i.name AS ingredient_name
        FROM order_ingredients oi
        JOIN ingredients i ON oi.ingredient_id = i.id
        WHERE oi.order_id = ? AND i.current_availability IS NOT NULL;
    `;
    const limitedIngredients = await new Promise((resolve, reject) => {
        db.all(getLimitedIngredientsSql, [orderId], (err, rows) => {
            if (err) return reject(err);
            resolve(rows);
        });
    });

    // 2. Increment current_availability for each limited ingredient
    if (limitedIngredients.length > 0) {
        const updateIngredientSql = `UPDATE ingredients SET current_availability = current_availability + 1 WHERE id = ?;`;
        const updatePromises = limitedIngredients.map(ing =>
            new Promise((resolve, reject) => {
                db.run(updateIngredientSql, [ing.ingredient_id], function (err) {
                    if (err) return reject(err);
                    if (this.changes === 0) {
                        console.warn(`No changes made when restoring ingredient ${ing.ingredient_name} (ID: ${ing.ingredient_id}).`);
                    }
                    resolve(null);
                });
            })
        );
        await Promise.all(updatePromises);
    }
};

// 2FA AUTHENTICATED USER API FUNCTIONS ---
/**
 * Deletes an order and restores the availability of its limited ingredients.
 * This operation is transactional.
 * Returns a promise that resolves with a success message if the order is deleted,
 * or rejects with an error object (e.g., order not found, not owned by user).
 */
exports.deleteOrder = (orderId, userId) => {
    return new Promise((resolve, reject) => {
        db.serialize(() => { // Ensures operations run in sequence within the connection
            db.run('BEGIN TRANSACTION;', async function (err) {
                if (err) {
                    return reject({ message: `Database error: ${err.message}` });
                }

                try {
                    // 1. Check if the order exists and if it belongs to the user
                    const order = await new Promise((res, rej) => {
                        db.get('SELECT id, user_id FROM orders WHERE id = ?', [orderId], (e, r) => e ? rej(e) : res(r));
                    });

                    if (!order) {
                        throw { message: `Order with ID ${orderId} not found.`, status: 404 };
                    }
                    if (order.user_id !== userId) {
                        throw { message: `Forbidden: You are not authorized to delete this order.`, status: 403 };
                    }

                    // 2. Restore ingredient availability for limited ingredients
                    await restoreLimitedIngredientsAvailability(orderId);

                    // 3. Delete associated order_ingredients
                    const deleteOrderIngredientsSql = `DELETE FROM order_ingredients WHERE order_id = ?;`;
                    await new Promise((res, rej) => {
                        db.run(deleteOrderIngredientsSql, [orderId], function (e) {
                            if (e) return rej(e);
                            res(null);
                        });
                    });

                    // 4. Delete the order itself
                    const deleteOrderSql = `DELETE FROM orders WHERE id = ?;`;
                    const result = await new Promise((res, rej) => {
                        db.run(deleteOrderSql, [orderId], function (e) {
                            if (e) return rej(e);
                            res(this); // 'this' contains changes
                        });
                    });

                    if (result.changes === 0) {
                        throw { message: `Failed to delete order ${orderId}. Order might not exist.`, status: 404 };
                    }

                    db.run('COMMIT;', (commitErr) => {
                        if (commitErr) {
                            return reject({ message: `Commit error: ${commitErr.message}` });
                        }
                        resolve({ message: `Order ${orderId} successfully deleted and ingredient availability restored.` });
                    });

                } catch (error) {
                    db.run('ROLLBACK;', (rollbackErr) => {
                        if (rollbackErr) {
                            console.error('Rollback error during order deletion:', rollbackErr.message);
                            return reject({ message: `Deletion failed and rollback error: ${error.message} - ${rollbackErr.message}`, status: error.status || 500 });
                        }
                        reject({ message: `Order deletion failed: ${error.message}`, status: error.status || 500 });
                    });
                }
            });
        });
    });
};
