const axios = require('axios');

/**
 * Instamojo Payment Utility
 * Uses test environment by default if configured
 */
class InstamojoService {
  constructor() {
    this.apiKey = process.env.INSTAMOJO_API_KEY;
    this.authToken = process.env.INSTAMOJO_AUTH_TOKEN;
    this.salt = process.env.INSTAMOJO_SALT;
    this.isTest = process.env.INSTAMOJO_MODE === 'test';

    this.baseUrl = this.isTest
      ? 'https://test.instamojo.com/api/1.1/'
      : 'https://www.instamojo.com/api/1.1/';
  }

  /**
   * Create a payment request
   * returns { success: boolean, payment_url: string, error: string }
   */
  async createPaymentRequest({ amount, purpose, buyer_name, email, phone }) {
    // If keys are missing, return a dummy successful response as requested
    if (!this.apiKey || !this.authToken) {
      console.warn("Instamojo keys missing. Returning dummy payment URL.");
      return {
        success: true,
        payment_url: `${process.env.CLIENT_URL || 'http://localhost:8080'}/payment-success?dummy=true&amount=${amount}`,
        is_dummy: true,
        payment_request_id: "DUMMY_" + Math.random().toString(36).substring(7)
      };
    }

    try {
      const response = await axios.post(
        `${this.baseUrl}payment-requests/`,
        {
          amount,
          purpose: purpose || 'Jewelry Scheme Payment',
          buyer_name,
          email,
          phone,
          redirect_url: `${process.env.BASE_URL || `http://localhost:${process.env.PORT || 5000}/api`}/payments/callback`,
          allow_repeated_payments: false,
          send_email: false,
          send_sms: false,
        },
        {
          headers: {
            'X-Api-Key': this.apiKey,
            'X-Auth-Token': this.authToken,
          },
        }
      );

      return {
        success: true,
        payment_url: response.data.payment_request.longurl,
        payment_request_id: response.data.payment_request.id
      };
    } catch (error) {
      console.error("Instamojo Error:", JSON.stringify(error.response?.data || error.message, null, 2));
      console.error("Instamojo Status Code:", error.response?.status);
      return {
        success: false,
        error: error.response?.data?.message || "Failed to initiate payment",
      };
    }
  }
}

module.exports = new InstamojoService();
