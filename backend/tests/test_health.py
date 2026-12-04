import unittest

from app.api.routes import health


class HealthEndpointTests(unittest.TestCase):
    def test_health_returns_ok(self):
        self.assertEqual(health(), {"status": "ok"})


if __name__ == "__main__":
    unittest.main()
