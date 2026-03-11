# Rechner POS API Testing - Complete Backend API Test Suite
# Tests: Health, Products CRUD, Sales, Debts, Dashboard, Demo Data

import pytest
import requests
import os

BASE_URL = os.environ.get('EXPO_PUBLIC_BACKEND_URL')
if not BASE_URL:
    raise ValueError("EXPO_PUBLIC_BACKEND_URL environment variable is required")
BASE_URL = BASE_URL.rstrip('/')

class TestHealth:
    """Health check endpoint"""

    def test_health_check(self, api_client):
        """Test GET /api/health returns 200"""
        response = api_client.get(f"{BASE_URL}/api/health")
        assert response.status_code == 200, f"Health check failed: {response.text}"
        data = response.json()
        assert "status" in data
        assert data["status"] == "ok"
        assert "timestamp" in data
        print("✓ Health check passed")

class TestProducts:
    """Product management tests"""

    def test_get_products_list(self, api_client):
        """Test GET /api/products returns list of products"""
        response = api_client.get(f"{BASE_URL}/api/products")
        assert response.status_code == 200, f"Get products failed: {response.text}"
        data = response.json()
        assert isinstance(data, list), "Products should be a list"
        assert len(data) > 0, "Should have demo products loaded"
        # Verify product structure
        product = data[0]
        assert "product_id" in product
        assert "name" in product
        assert "price" in product
        assert "stock" in product
        assert "active" in product
        assert "_id" not in product, "MongoDB _id should be excluded"
        print(f"✓ Get products passed: {len(data)} products found")

    def test_create_product_and_verify(self, api_client):
        """Test POST /api/products creates product and verify with GET"""
        create_payload = {
            "name": "TEST_Testkaffee",
            "price": 3.50,
            "category": "TEST_Getränke",
            "stock": 50,
            "min_stock": 10
        }
        create_response = api_client.post(f"{BASE_URL}/api/products", json=create_payload)
        assert create_response.status_code == 200, f"Create product failed: {create_response.text}"
        created = create_response.json()
        assert created["name"] == create_payload["name"]
        assert created["price"] == create_payload["price"]
        assert "product_id" in created
        assert "_id" not in created, "MongoDB _id should be excluded"
        product_id = created["product_id"]

        # Verify persistence with GET
        get_response = api_client.get(f"{BASE_URL}/api/products/{product_id}")
        assert get_response.status_code == 200, f"Get single product failed: {get_response.text}"
        fetched = get_response.json()
        assert fetched["product_id"] == product_id
        assert fetched["name"] == create_payload["name"]
        print(f"✓ Create and verify product passed: {product_id}")

    def test_update_product(self, api_client):
        """Test PUT /api/products/{id} updates product"""
        # Get first product
        response = api_client.get(f"{BASE_URL}/api/products")
        products = response.json()
        if len(products) == 0:
            pytest.skip("No products to test update")
        product_id = products[0]["product_id"]

        # Update product
        update_payload = {"price": 99.99}
        update_response = api_client.put(f"{BASE_URL}/api/products/{product_id}", json=update_payload)
        assert update_response.status_code == 200, f"Update product failed: {update_response.text}"
        updated = update_response.json()
        assert updated["price"] == 99.99
        print(f"✓ Update product passed: {product_id}")

    def test_archive_product(self, api_client):
        """Test DELETE /api/products/{id} archives product"""
        # Get products with active=false
        response = api_client.get(f"{BASE_URL}/api/products?active_only=false")
        products = response.json()
        if len(products) == 0:
            pytest.skip("No products to test archive")
        product_id = products[0]["product_id"]

        # Archive
        archive_response = api_client.delete(f"{BASE_URL}/api/products/{product_id}")
        assert archive_response.status_code == 200, f"Archive failed: {archive_response.text}"
        data = archive_response.json()
        assert data["status"] == "archived"
        print(f"✓ Archive product passed: {product_id}")

    def test_adjust_stock_incoming(self, api_client):
        """Test POST /api/products/{id}/stock with incoming type"""
        # Get first product
        response = api_client.get(f"{BASE_URL}/api/products")
        products = response.json()
        if len(products) == 0:
            pytest.skip("No products to test stock adjustment")
        product = products[0]
        product_id = product["product_id"]
        old_stock = product["stock"]

        # Adjust stock
        adjust_payload = {"quantity": 10, "type": "incoming", "note": "Test incoming"}
        adjust_response = api_client.post(f"{BASE_URL}/api/products/{product_id}/stock", json=adjust_payload)
        assert adjust_response.status_code == 200, f"Stock adjustment failed: {adjust_response.text}"
        data = adjust_response.json()
        assert data["new_stock"] == old_stock + 10
        assert data["old_stock"] == old_stock
        print(f"✓ Stock adjustment passed: {product_id} stock {old_stock} -> {data['new_stock']}")

class TestSales:
    """Sales management tests"""

    def test_create_sale_cash(self, api_client):
        """Test POST /api/sales creates sale with cash payment and reduces stock"""
        # Get first product
        response = api_client.get(f"{BASE_URL}/api/products")
        products = response.json()
        if len(products) == 0:
            pytest.skip("No products for sale test")
        product = products[0]
        product_id = product["product_id"]
        old_stock = product["stock"]

        # Create sale
        sale_payload = {
            "items": [{"product_id": product_id, "quantity": 2}],
            "payment_method": "cash"
        }
        sale_response = api_client.post(f"{BASE_URL}/api/sales", json=sale_payload)
        assert sale_response.status_code == 200, f"Create sale failed: {sale_response.text}"
        sale = sale_response.json()
        assert "sale_id" in sale
        assert sale["payment_method"] == "cash"
        assert sale["status"] == "completed"
        assert len(sale["items"]) == 1
        assert sale["items"][0]["product_id"] == product_id
        assert "_id" not in sale, "MongoDB _id should be excluded"

        # Verify stock was reduced
        verify_response = api_client.get(f"{BASE_URL}/api/products/{product_id}")
        updated_product = verify_response.json()
        assert updated_product["stock"] == old_stock - 2, "Stock should be reduced by 2"
        print(f"✓ Create sale passed: {sale['sale_id']}, stock reduced from {old_stock} to {updated_product['stock']}")

    def test_create_sale_unpaid_creates_debt(self, api_client):
        """Test POST /api/sales with unpaid payment creates debt"""
        # Get first product
        response = api_client.get(f"{BASE_URL}/api/products")
        products = response.json()
        if len(products) == 0:
            pytest.skip("No products for sale test")
        product = products[0]
        product_id = product["product_id"]

        # Create unpaid sale
        sale_payload = {
            "items": [{"product_id": product_id, "quantity": 1}],
            "payment_method": "unpaid",
            "customer_name": "TEST_Unpaid Customer",
            "customer_phone": "+49 170 1234567"
        }
        sale_response = api_client.post(f"{BASE_URL}/api/sales", json=sale_payload)
        assert sale_response.status_code == 200, f"Create unpaid sale failed: {sale_response.text}"
        sale = sale_response.json()
        assert sale["payment_method"] == "unpaid"
        assert "debt_id" in sale
        assert sale["debt_id"] is not None

        # Verify debt was created
        debt_id = sale["debt_id"]
        debt_response = api_client.get(f"{BASE_URL}/api/debts/{debt_id}")
        assert debt_response.status_code == 200, f"Get debt failed: {debt_response.text}"
        debt = debt_response.json()
        assert debt["customer_name"] == "TEST_Unpaid Customer"
        assert debt["status"] == "open"
        assert debt["remaining_amount"] == sale["total"]
        print(f"✓ Unpaid sale creates debt: sale_id={sale['sale_id']}, debt_id={debt_id}")

    def test_get_sales(self, api_client):
        """Test GET /api/sales returns sales list"""
        response = api_client.get(f"{BASE_URL}/api/sales")
        assert response.status_code == 200, f"Get sales failed: {response.text}"
        sales = response.json()
        assert isinstance(sales, list)
        if len(sales) > 0:
            assert "sale_id" in sales[0]
            assert "_id" not in sales[0], "MongoDB _id should be excluded"
        print(f"✓ Get sales passed: {len(sales)} sales found")

    def test_get_last_sale(self, api_client):
        """Test GET /api/sales/last returns last completed sale"""
        response = api_client.get(f"{BASE_URL}/api/sales/last")
        assert response.status_code == 200, f"Get last sale failed: {response.text}"
        # Can be null if no sales
        print("✓ Get last sale passed")

class TestDebts:
    """Debt management tests"""

    def test_get_debts_list(self, api_client):
        """Test GET /api/debts returns debts list"""
        response = api_client.get(f"{BASE_URL}/api/debts")
        assert response.status_code == 200, f"Get debts failed: {response.text}"
        debts = response.json()
        assert isinstance(debts, list)
        if len(debts) > 0:
            debt = debts[0]
            assert "debt_id" in debt
            assert "customer_name" in debt
            assert "remaining_amount" in debt
            assert "status" in debt
            assert "_id" not in debt, "MongoDB _id should be excluded"
        print(f"✓ Get debts passed: {len(debts)} debts found")

    def test_create_debt_and_verify(self, api_client):
        """Test POST /api/debts creates debt entry"""
        debt_payload = {
            "customer_name": "TEST_Debt Customer",
            "amount": 50.00,
            "phone": "+49 171 9999999",
            "note": "Test debt",
            "due_date": "2026-03-01"
        }
        create_response = api_client.post(f"{BASE_URL}/api/debts", json=debt_payload)
        assert create_response.status_code == 200, f"Create debt failed: {create_response.text}"
        debt = create_response.json()
        assert debt["customer_name"] == debt_payload["customer_name"]
        assert debt["original_amount"] == 50.00
        assert debt["remaining_amount"] == 50.00
        assert debt["status"] == "open"
        assert "debt_id" in debt
        assert "_id" not in debt, "MongoDB _id should be excluded"
        debt_id = debt["debt_id"]

        # Verify with GET
        get_response = api_client.get(f"{BASE_URL}/api/debts/{debt_id}")
        assert get_response.status_code == 200
        fetched = get_response.json()
        assert fetched["debt_id"] == debt_id
        print(f"✓ Create debt passed: {debt_id}")

    def test_add_payment_to_debt(self, api_client):
        """Test POST /api/debts/{id}/payments adds partial payment"""
        # Get first open debt
        response = api_client.get(f"{BASE_URL}/api/debts?status=open")
        debts = response.json()
        if len(debts) == 0:
            pytest.skip("No open debts for payment test")
        debt = debts[0]
        debt_id = debt["debt_id"]
        remaining = debt["remaining_amount"]

        # Add partial payment
        payment_payload = {"amount": min(5.00, remaining), "note": "Test payment"}
        payment_response = api_client.post(f"{BASE_URL}/api/debts/{debt_id}/payments", json=payment_payload)
        assert payment_response.status_code == 200, f"Add payment failed: {payment_response.text}"
        updated = payment_response.json()
        expected_remaining = round(remaining - payment_payload["amount"], 2)
        assert abs(updated["remaining_amount"] - expected_remaining) < 0.01, f"Expected {expected_remaining}, got {updated['remaining_amount']}"
        assert len(updated["payments"]) > 0
        assert "_id" not in updated, "MongoDB _id should be excluded"
        print(f"✓ Add payment passed: debt_id={debt_id}, remaining={updated['remaining_amount']}")

    def test_debts_filter_by_status(self, api_client):
        """Test GET /api/debts with status filter"""
        # Test open filter
        response = api_client.get(f"{BASE_URL}/api/debts?status=open")
        assert response.status_code == 200
        open_debts = response.json()
        # All should be open or partially_paid
        for debt in open_debts:
            assert debt["status"] in ["open", "partially_paid"]
        print(f"✓ Debts filter passed: {len(open_debts)} open debts")

class TestDashboard:
    """Dashboard statistics tests"""

    def test_get_dashboard_statistics(self, api_client):
        """Test GET /api/dashboard returns dashboard statistics"""
        response = api_client.get(f"{BASE_URL}/api/dashboard")
        assert response.status_code == 200, f"Get dashboard failed: {response.text}"
        data = response.json()

        # Verify required fields
        required_fields = [
            "revenue_today", "sales_count_today", "total_open_debt",
            "overdue_debts_count", "due_today_count", "low_stock_count",
            "low_stock_products", "best_sellers", "overdue_debts", "due_today_debts"
        ]
        for field in required_fields:
            assert field in data, f"Missing field: {field}"

        # Verify types
        assert isinstance(data["revenue_today"], (int, float))
        assert isinstance(data["sales_count_today"], int)
        assert isinstance(data["total_open_debt"], (int, float))
        assert isinstance(data["low_stock_products"], list)
        assert isinstance(data["best_sellers"], list)

        # Check for MongoDB _id exclusion
        for product in data["low_stock_products"]:
            assert "_id" not in product, "MongoDB _id should be excluded"

        print(f"✓ Dashboard statistics passed: revenue={data['revenue_today']}, sales={data['sales_count_today']}")

class TestDemoData:
    """Demo data management tests"""

    def test_delete_all_data(self, api_client):
        """Test DELETE /api/demo-data deletes all data"""
        response = api_client.delete(f"{BASE_URL}/api/demo-data")
        assert response.status_code == 200, f"Delete all data failed: {response.text}"
        data = response.json()
        assert "message" in data

        # Verify products are deleted
        verify_response = api_client.get(f"{BASE_URL}/api/products")
        products = verify_response.json()
        assert len(products) == 0, "Products should be empty after delete"
        print("✓ Delete all data passed")

    def test_load_demo_data(self, api_client):
        """Test POST /api/demo-data/load loads demo data"""
        response = api_client.post(f"{BASE_URL}/api/demo-data/load", json={})
        assert response.status_code == 200, f"Load demo data failed: {response.text}"
        data = response.json()
        assert "products" in data
        assert "debts" in data
        assert "sales" in data
        assert data["products"] > 0
        assert data["debts"] > 0
        assert data["sales"] > 0

        # Verify products were loaded
        verify_response = api_client.get(f"{BASE_URL}/api/products")
        products = verify_response.json()
        assert len(products) == data["products"]
        print(f"✓ Load demo data passed: {data['products']} products, {data['debts']} debts, {data['sales']} sales")
