[![Review Assignment Due Date](https://classroom.github.com/assets/deadline-readme-button-22041afd0340ce965d47ae6ef1cefeee28c7c493a6346c4f15d667ab976d596c.svg)](https://classroom.github.com/a/xnU44QZi)
# Exam #2: "Restaurant Application"
## Student: s343720 Pispola Alessandro 

## React Client Application Routes

- **Route `/`:** Main page of the application. Displays the order configurator, allowing users to select a base dish, size, and ingredients.
- **Route `/login`:** Displays the login form for user authentication.
- **Route `/login-totp`:** Displays the form for Two-Factor Authentication (2FA) using a TOTP code after a standard login.
- **Route `/past-orders`:** Displays a list of the authenticated user's past orders.
- **Route `/orders/:orderId`:** Displays the full details of a specific past order, identified by its `orderId`.

## API Server

### Authentication
- **POST `/api/session`**
  - **Request body:** `{ "username": "<email>", "password": "<password>" }`
  - **Response body:** `{ "id": 1, "name": "User", "email": "...", "is_totp": false }`
- **POST `/api/session/totp`**
  - **Request body:** `{ "code": "<totp_code>" }`
  - **Response body:** `{ "id": 1, "name": "User", "email": "...", "is_totp": true }`
- **DELETE `/api/session`**
  - Logs out the current user and clears the session.
- **GET `/api/session/current`**
  - **Response body:** The current user's info if authenticated, otherwise a 401 error.

### Menu & Ingredients
- **GET `/api/menu/items`**
  - **Response body:** `{ "baseDishes": [...], "sizes": [...] }`
- **GET `/api/ingredients`**
  - **Response body:** `{ "ingredients": [...] }`
- **GET `/api/ingredients/incompatibilities`**
  - **Response body:** `{ "incompatibilities": [...] }`
- **GET `/api/ingredients/dependencies`**
  - **Response body:** `{ "dependencies": [...] }`

### Orders
- **GET `/api/orders`**
  - **Response body:** An array of simplified order objects for the authenticated user: `[{ "id": 1, "order_date": "..." }, ...]`
- **GET `/api/orders/:id`**
  - **Request parameters:** `id` (the order ID).
  - **Response body:** A full order object with details and ingredients.
- **POST `/api/orders`**
  - **Request body:** `{ "base_dish_id": 1, "size_id": 1, "ingredients": [1, 2, ...] }`
  - **Response body:** `{ "orderId": <new_order_id>, "message": "..." }`
- **DELETE `/api/orders/:id`**
  - **Request parameters:** `id` (the order ID). Requires 2FA authentication for the session.
  - **Response body:** `{ "message": "..." }`

## Database Tables

- **Table `users`:** Stores user credentials (email, hashed password, salt) and 2FA secret.
- **Table `base_dishes`:** Stores the available base dishes (e.g., pizza, pasta).
- **Table `sizes`:** Stores the available sizes with their price and max ingredient limit.
- **Table `ingredients`:** Stores all ingredients with their price and availability.
- **Table `ingredient_incompatibilities`:** Stores pairs of ingredients that cannot be in the same order.
- **Table `ingredient_dependencies`:** Stores rules where one ingredient requires another.
- **Table `orders`:** Stores the main information for each order placed by a user.
- **Table `order_ingredients`:** A junction table linking ingredients to specific orders.

## Main React Components

- **`App.jsx`:** The root component. Manages routing, global user state, and authentication logic.
- **`OrderConfigurator.jsx`:** The main component for creating an order. Manages the state of the current configuration and all business logic validations on the client side.
- **`IngredientList.jsx`:** A "dumb" component that displays the list of all available ingredients and handles user interaction for adding/removing them.
- **`CurrentOrderSummary.jsx`:** A "dumb" component that displays a summary of the order being configured, including base dish, size, selected ingredients, and total price.
- **`PastOrders.jsx`:** Displays a list of the user's previous orders, fetched from the API.
- **`OrderDetails.jsx`:** Displays all the details of a single past order and handles the logic for order cancellation.
- **`LoginForm.jsx` & `TotpForm.jsx`:** Components for handling standard and 2FA login.


(only _main_ components, minor ones may be skipped)

## Screenshot

![Screenshot](./img/HomePage.png)
![Screenshot](./img/PastOrders.png)
![Screenshot](./img/OrdersDetail.png)

## Users Credentials

- user1@restaurant.com / password_user1
- user2@restaurant.com / password_user2
- user3@restaurant.com / password_user3
- user4@restaurant.com / password_user4
- user5@restaurant.com / password_user5

*All users are standard users. The ability to delete orders is granted by authenticating with 2FA.*