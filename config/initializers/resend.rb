# Production mail (password resets) is sent through Resend's API.
# Unset outside production; dev and test never deliver through it.
Resend.api_key = ENV["RESEND_API_KEY"] if ENV["RESEND_API_KEY"].present?
