-- MySQL script for DigitalMarket (products, users, orders, order_items)
CREATE DATABASE IF NOT EXISTS digitalmarket;
USE digitalmarket;

CREATE TABLE IF NOT EXISTS users (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(100),
  email VARCHAR(150) UNIQUE,
  password VARCHAR(255),
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS products (
  id INT PRIMARY KEY,
  category VARCHAR(100),
  name VARCHAR(200),
  description TEXT,
  price DECIMAL(10,2),
  stock INT,
  image VARCHAR(500)
);

CREATE TABLE IF NOT EXISTS orders (
  id INT AUTO_INCREMENT PRIMARY KEY,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  user_id INT,
  delivery_type VARCHAR(50),
  delivery_address VARCHAR(300),
  payment_method VARCHAR(50),
  total DECIMAL(10,2),
  status VARCHAR(50)
);

CREATE TABLE IF NOT EXISTS order_items (
  id INT AUTO_INCREMENT PRIMARY KEY,
  order_id INT,
  product_id INT,
  quantity INT,
  price DECIMAL(10,2)
);
