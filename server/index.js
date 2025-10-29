'use strict';

// Imports
const express = require('express');
const morgan = require('morgan');
const cors = require('cors');
const { check, validationResult } = require('express-validator');
const passport = require('passport');
const LocalStrategy = require('passport-local');
const TotpStrategy = require('passport-totp').Strategy;
const session = require('express-session');
const base32 = require('thirty-two');
const dao = require('./dao');

// Express Application Initialization
const app = express();
const PORT = 3001; // Server port

// Middleware Configuration
app.use(morgan('dev')); // HTTP request logging
app.use(express.json()); // JSON request body parsing
app.use(cors({ // CORS configuration to allow requests from the React frontend
	origin: ['http://localhost:5173', 'http://127.0.0.1:5173'],
	credentials: true,
}));
app.use(session({ // Express session configuration
	secret: "bbb46b9b4b6493b4b6d1273a098041f8a67a131e64cba9143629c00e167e86a8", 
	resave: false,
	saveUninitialized: false,
}));
app.use(passport.authenticate('session')); // Passport middleware to manage login sessions

// --- Passport.js Authentication Configuration ---
// Local Strategy (Username/Password)
passport.use(new LocalStrategy(
	async function verify(username, password, callback) {
		const user = await dao.getUser(username, password); // Delegates verification to the DAO
		if (!user) {
			return callback(null, false, 'Invalid username or password.');
		}
		return callback(null, user);
	}
));

// TOTP Strategy (Two-Factor Authentication)
passport.use(new TotpStrategy(
	function (user, done) {
		if (!user.secret) return done(new Error('TOTP not configured.'));
		return done(null, base32.decode(user.secret), 30); // Uses user's secret for TOTP verification
	}
));

// User Serialization and Deserialization for Passport
passport.serializeUser(function (user, callback) {
	callback(null, user); // Stores the entire user object in the session
});

passport.deserializeUser(function (user, callback) {
	return callback(null, user); // Retrieves the user object from the session
});

// --- Authentication and Authorization Helper Functions ---
// Middleware to check if the user is authenticated
const isLoggedIn = (req, res, next) => {
	if (req.isAuthenticated()) return next(); // User authenticated, proceed
	return res.status(401).json({ error: 'Not authorized' }); // User not authenticated, 401 error
};

// Function to prepare user information to send to the client
function getClientUserInfo(req) {
	const user = req.user;
	const userInfo = { id: user.id, name: user.name, email: user.username, is_totp: req.session.method === 'totp' };
	return userInfo;
}

// --- API ROUTES for Authentication ---
// POST /api/session: Login (Local authentication with username/password)
app.post('/api/session', function (req, res, next) {
	passport.authenticate('local', (err, user, info) => {
		if (err) return next(err); // Generic Passport error
		if (!user) { // Invalid credentials
			return res.status(401).json({ error: info.message || info });
		}
		req.logIn(user, (err) => { // Establish login session
			if (err) return next(err);
			delete req.session.method; // Reset 2FA flag (if present from previous sessions)
			return res.status(200).json(getClientUserInfo(req)); // Return user info
		});
	})(req, res, next);
});

// POST /api/session/totp: 2FA Authentication (after password authentication)
app.post('/api/session/totp', isLoggedIn, passport.authenticate('totp'), (req, res) => {
	req.session.method = 'totp'; // Flag session as 2FA authenticated
	res.status(200).json(getClientUserInfo(req)); // Return updated user info
});

// DELETE /api/session: Logout
app.delete('/api/session', isLoggedIn, (req, res) => {
	req.logout(() => req.session.destroy(() => { // Destroy server-side session
		res.clearCookie('connect.sid'); // Remove session cookie from client
		res.status(200).json({}); // Confirm logout
	}));
});

// GET /api/session/current: Check current session
app.get('/api/session/current', (req, res) => {
	if (req.isAuthenticated()) { // If user is authenticated
		res.status(200).json(getClientUserInfo(req)); // Return user info
	} else { // If not authenticated
		res.status(401).json({ error: 'Not authenticated' });
	}
});

// --- Restaurant API ROUTES ---
/**
 * GET /api/menu/items
 * Returns the list of base dishes and available sizes.
 * Does not require authentication.
 */
app.get('/api/menu/items', async (req, res) => {
	try {

		// Using Promise.all to fetch both in parallel for efficiency
		const [baseDishes, sizes] = await Promise.all([
			dao.getBaseDishes(),
			dao.getSizes()
		]);

		res.json({
			baseDishes: baseDishes,
			sizes: sizes
		});
	} catch (err) {
		console.error('Error fetching menu items:', err);
		res.status(500).json({ error: `Database error during menu items fetch: ${err.message}` });
	}
});

/**
 * GET /api/ingredients
 * Returns the list of ingredients with their current availability.
 * Does not require authentication.
 */
app.get('/api/ingredients', async (req, res) => {
	try {
		const ingredients = await dao.getIngredients(); // Call DAO function for ingredients

		res.json({
			ingredients: ingredients,
		});
	} catch (err) {
		console.error('Error fetching ingredients:', err); // Log error for debugging
		// Corrected error message:
		res.status(500).json({ error: `Database error during ingredients fetch: ${err.message}` });
	}
});

/**
 * GET /api/ingredients/incompatibilities
 * Returns the list of all ingredient incompatibilities.
 * Does not require authentication.
 */
app.get('/api/ingredients/incompatibilities', async (req, res) => {
	try {
		const incompatibilities = await dao.getIngredientIncompatibilities();

		res.json({
			incompatibilities: incompatibilities,
		});
	} catch (err) {
		console.error('Error fetching ingredient incompatibilities:', err);
		res.status(500).json({ error: `Database error during ingredient incompatibilities fetch: ${err.message}` });
	}
});

/**
 * GET /api/ingredients/dependencies
 * Returns the list of all ingredient dependencies.
 * Does not require authentication.
 */
app.get('/api/ingredients/dependencies', async (req, res) => {
	try {
		const dependencies = await dao.getIngredientDependencies();

		res.json({
			dependencies: dependencies,
		});
	} catch (err) {
		console.error('Error fetching ingredient dependencies:', err);
		res.status(500).json({ error: `Database error during ingredient dependencies fetch: ${err.message}` });
	}
});

/**
 * POST /api/orders
 * Creates a new order. Requires authentication.
 * Input: { base_dish_id: number, size_id: number, ingredients: number[] }
 */
app.post('/api/orders',
	isLoggedIn,
	[
		check('base_dish_id').isInt({ min: 1 }).withMessage('Invalid base dish ID.'),
		check('size_id').isInt({ min: 1 }).withMessage('Invalid size ID.'),
		check('ingredients').isArray().withMessage('Ingredients must be an array.')
			.custom(value => value.every(id => typeof id === 'number' && id > 0)).withMessage('Each ingredient ID must be a positive number.')
	],
	async (req, res) => {
		const errors = validationResult(req);
		if (!errors.isEmpty()) {
			return res.status(422).json({ errors: errors.array() });
		}

		const orderData = req.body;
		const userId = req.user.id; // Get the ID of the logged-in user

		try {
			const result = await dao.createOrder(orderData, userId);
			res.status(201).json(result);
		} catch (err) {
			console.error('Error creating order:', err.message);
			res.status(err.status || 500).json({ error: err.message || 'Failed to create order due to validation or database error.' });
		}
	}
);

// GET /api/orders
// Returns the list of all the past orders of an authenticated user.
app.get('/api/orders', isLoggedIn, async (req, res) => {
	try {
		const userId = req.user.id;
		const orders = await dao.getOrdersByUserId(userId);
		res.status(200).json(orders);
	} catch (err) {
		console.error("Error retrieving orders:", err);
		res.status(500).json({ error: `Failed to retrieve orders: ${err.message || err}` });
	}
});

/**
 * GET /api/orders/:id
 * Retrieves the full details of a specific order and requires user authentication.
 * The order ID in the URL is validated to be a positive integer.
 */
app.get('/api/orders/:id', isLoggedIn, [check('id').isInt({ min: 1 })], async (req, res) => {
	const errors = validationResult(req);
	if (!errors.isEmpty()) {
		return res.status(422).json({ errors: errors.array() });
	}

	try {
		const orderId = req.params.id;
		const userId = req.user.id;

		const order = await dao.getOrderDetailsById(orderId, userId);

		if (!order) {
			return res.status(404).json({ error: 'Order not found or not accessible.' });
		}

		res.status(200).json(order);

	} catch (err) {
		console.error("Error retrieving order details:", err);
		res.status(500).json({ error: `Failed to retrieve order details: ${err.message || err}` });
	}
});


/**
 * DELETE /api/orders/:id
 * Deletes a specific order and restores the availability of ingredients.
 * Access: Requires authentication (isLoggedIn) and the user must be authenticated with 2FA (TOTP)
*/
app.delete('/api/orders/:id', isLoggedIn, [check('id').isInt({ min: 1 })], async (req, res) => {
	const errors = validationResult(req);
	if (!errors.isEmpty()) {
		return res.status(422).json({ errors: errors.array() });
	}

	try {
		const orderId = req.params.id;
		const userId = req.user.id;
		const is2FAAuthenticated = req.session.method === 'totp';

		if (!is2FAAuthenticated) {
			return res.status(403).json({ error: 'Forbidden: Only users with 2FA authentication can delete orders.' });
		}

		const result = await dao.deleteOrder(orderId, userId);
		res.status(200).json(result);

	} catch (err) {
		console.error("Error deleting order:", err);
		res.status(err.status || 500).json({ error: err.message || 'Failed to delete order.' });
	}
});

// Server Startup
app.listen(PORT, () => console.log(`--- Server started on http://localhost:${PORT} ---`));