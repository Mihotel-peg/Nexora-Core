-- =============================================================================
-- 寰序核心 Nexora Core Banking —— 数据库建表脚本（MySQL 8.0+）
-- 导出时间：2026-12-01
-- 库名：nexora_core    字符集：utf8mb4 / utf8mb4_0900_ai_ci
-- 用法（SQLyog 或命令行）：
--   CREATE DATABASE IF NOT EXISTS nexora_core CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci;
--   USE nexora_core;
--   然后执行本文件。应用启动时 Hibernate(ddl-auto=update) 也会自动补齐缺失表。
-- =============================================================================

/*!40101 SET @OLD_CHARACTER_SET_CLIENT=@@CHARACTER_SET_CLIENT */;
/*!40101 SET @OLD_CHARACTER_SET_RESULTS=@@CHARACTER_SET_RESULTS */;
/*!40101 SET @OLD_COLLATION_CONNECTION=@@COLLATION_CONNECTION */;
/*!50503 SET NAMES utf8mb4 */;
/*!40103 SET @OLD_TIME_ZONE=@@TIME_ZONE */;
/*!40103 SET TIME_ZONE='+00:00' */;
/*!40014 SET @OLD_UNIQUE_CHECKS=@@UNIQUE_CHECKS, UNIQUE_CHECKS=0 */;
/*!40014 SET @OLD_FOREIGN_KEY_CHECKS=@@FOREIGN_KEY_CHECKS, FOREIGN_KEY_CHECKS=0 */;
/*!40101 SET @OLD_SQL_MODE=@@SQL_MODE, SQL_MODE='NO_AUTO_VALUE_ON_ZERO' */;
/*!40111 SET @OLD_SQL_NOTES=@@SQL_NOTES, SQL_NOTES=0 */;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
DROP TABLE IF EXISTS `accounts`;
CREATE TABLE `accounts` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `account_no` varchar(32) NOT NULL,
  `balance` decimal(18,2) NOT NULL,
  `created_at` datetime(6) NOT NULL,
  `currency` varchar(8) NOT NULL,
  `updated_at` datetime(6) NOT NULL,
  `user_id` bigint NOT NULL,
  `version` bigint NOT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_accounts_user` (`user_id`),
  UNIQUE KEY `uk_accounts_no` (`account_no`)
) ENGINE=InnoDB AUTO_INCREMENT=4 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
DROP TABLE IF EXISTS `captcha_challenges`;
CREATE TABLE `captcha_challenges` (
  `token` varchar(64) NOT NULL,
  `answer` varchar(8) NOT NULL,
  `expires_at` datetime(6) NOT NULL,
  `used` bit(1) NOT NULL,
  PRIMARY KEY (`token`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
DROP TABLE IF EXISTS `investments`;
CREATE TABLE `investments` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `account_id` bigint NOT NULL,
  `expected_interest` decimal(18,2) NOT NULL,
  `maturity_at` datetime(6) NOT NULL,
  `monthly_rate` decimal(8,6) NOT NULL,
  `principal` decimal(18,2) NOT NULL,
  `product_id` bigint NOT NULL,
  `product_name` varchar(64) NOT NULL,
  `redeemed_at` datetime(6) DEFAULT NULL,
  `start_at` datetime(6) NOT NULL,
  `status` varchar(16) NOT NULL,
  `term_months` int NOT NULL,
  `user_id` bigint NOT NULL,
  PRIMARY KEY (`id`),
  KEY `idx_invest_user` (`user_id`,`start_at`)
) ENGINE=InnoDB AUTO_INCREMENT=3 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
DROP TABLE IF EXISTS `loans`;
CREATE TABLE `loans` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `account_id` bigint NOT NULL,
  `amount` decimal(18,2) NOT NULL,
  `annual_rate` decimal(8,6) NOT NULL,
  `disbursed_at` datetime(6) NOT NULL,
  `due_at` datetime(6) NOT NULL,
  `purpose` varchar(120) DEFAULT NULL,
  `repaid_amount` decimal(18,2) NOT NULL,
  `repaid_at` datetime(6) DEFAULT NULL,
  `status` varchar(16) NOT NULL,
  `term_months` int NOT NULL,
  `total_interest` decimal(18,2) NOT NULL,
  `total_repayment` decimal(18,2) NOT NULL,
  `user_id` bigint NOT NULL,
  PRIMARY KEY (`id`),
  KEY `idx_loan_user` (`user_id`,`disbursed_at`)
) ENGINE=InnoDB AUTO_INCREMENT=3 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
DROP TABLE IF EXISTS `sms_codes`;
CREATE TABLE `sms_codes` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `code` varchar(6) NOT NULL,
  `created_at` datetime(6) NOT NULL,
  `expires_at` datetime(6) NOT NULL,
  `phone` varchar(11) NOT NULL,
  `purpose` varchar(16) NOT NULL,
  `used` bit(1) NOT NULL,
  PRIMARY KEY (`id`),
  KEY `idx_sms_phone_purpose` (`phone`,`purpose`,`created_at`)
) ENGINE=InnoDB AUTO_INCREMENT=4 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
DROP TABLE IF EXISTS `transactions`;
CREATE TABLE `transactions` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `account_id` bigint NOT NULL,
  `amount` decimal(18,2) NOT NULL,
  `balance_after` decimal(18,2) NOT NULL,
  `channel` varchar(24) NOT NULL,
  `created_at` datetime(6) NOT NULL,
  `memo` varchar(120) DEFAULT NULL,
  `type` varchar(24) NOT NULL,
  `user_id` bigint NOT NULL,
  PRIMARY KEY (`id`),
  KEY `idx_txn_user_time` (`user_id`,`created_at`)
) ENGINE=InnoDB AUTO_INCREMENT=8 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
DROP TABLE IF EXISTS `user_sessions`;
CREATE TABLE `user_sessions` (
  `token` varchar(64) NOT NULL,
  `created_at` datetime(6) NOT NULL,
  `expires_at` datetime(6) NOT NULL,
  `user_agent` varchar(255) DEFAULT NULL,
  `user_id` bigint NOT NULL,
  PRIMARY KEY (`token`),
  KEY `idx_sessions_user` (`user_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
DROP TABLE IF EXISTS `users`;
CREATE TABLE `users` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `created_at` datetime(6) NOT NULL,
  `last_login_at` datetime(6) DEFAULT NULL,
  `nickname` varchar(32) NOT NULL,
  `password_cipher` varchar(255) NOT NULL,
  `password_hash` varchar(100) NOT NULL,
  `pay_password_hash` varchar(100) DEFAULT NULL,
  `pay_password_set` bit(1) NOT NULL,
  `phone` varchar(11) NOT NULL,
  `status` varchar(16) NOT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_users_phone` (`phone`)
) ENGINE=InnoDB AUTO_INCREMENT=4 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
DROP TABLE IF EXISTS `wealth_products`;
CREATE TABLE `wealth_products` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `active` bit(1) NOT NULL,
  `code` varchar(32) NOT NULL,
  `min_amount` decimal(18,2) NOT NULL,
  `monthly_rate` decimal(8,6) NOT NULL,
  `name` varchar(64) NOT NULL,
  `risk_level` varchar(8) NOT NULL,
  `sort_no` int NOT NULL,
  `tagline` varchar(120) DEFAULT NULL,
  `term_months` int NOT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_product_code` (`code`)
) ENGINE=InnoDB AUTO_INCREMENT=5 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;
/*!40103 SET TIME_ZONE=@OLD_TIME_ZONE */;

/*!40101 SET SQL_MODE=@OLD_SQL_MODE */;
/*!40014 SET FOREIGN_KEY_CHECKS=@OLD_FOREIGN_KEY_CHECKS */;
/*!40014 SET UNIQUE_CHECKS=@OLD_UNIQUE_CHECKS */;
/*!40101 SET CHARACTER_SET_CLIENT=@OLD_CHARACTER_SET_CLIENT */;
/*!40101 SET CHARACTER_SET_RESULTS=@OLD_CHARACTER_SET_RESULTS */;
/*!40101 SET COLLATION_CONNECTION=@OLD_COLLATION_CONNECTION */;
/*!40111 SET SQL_NOTES=@OLD_SQL_NOTES */;


-- =============================================================================
-- 初始化理财产品（应用启动时 DataInitializer 也会幂等插入；此处便于纯 SQL 部署）
-- 月利率：3 个月 0.86% / 6 个月 1.05% / 12 个月 1.12% / 36 个月 1.30%
-- =============================================================================
INSERT INTO wealth_products (code, name, term_months, monthly_rate, min_amount, risk_level, tagline, active, sort_no)
VALUES
  ('NX-W3',  '寰序 · 季盈', 3,  0.008600, 1000.00,  'R1', '3 个月灵活周转，月月生息', 1, 1),
  ('NX-W6',  '寰序 · 半载', 6,  0.010500, 1000.00,  'R1', '半年稳健增值，收益更进一步', 1, 2),
  ('NX-W12', '寰序 · 周岁', 12, 0.011200, 5000.00,  'R2', '一年期主力产品，攻守兼备', 1, 3),
  ('NX-W36', '寰序 · 长青', 36, 0.013000, 10000.00, 'R2', '三年期长期主义，复利心态', 1, 4)
ON DUPLICATE KEY UPDATE name = VALUES(name), monthly_rate = VALUES(monthly_rate);