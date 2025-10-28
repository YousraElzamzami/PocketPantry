# User Table 
CREATE TABLE users (
    -- Auto generated unique user ID 
    user_id SERIAL PRIMARY KEY,
    -- Display Name chosen during signup   
    username VARCHAR(100) NOT NULL,
    -- User email: must be unqiue ()
    email VARCHAR(255) UNIQUE NOT NULL 

    -- **** Talk with team about FastAPI vs AWS authentication services 
)

CREATE TABLE user_restriction (
    -- Links to user ID from users table 
    user_id INT REFERENCES users(user_id)
    -- Link to diet type table
    diet_id INT REFERENCES dieting_restriction(diet_id)
    PRIMARY KEY (user_id, diet_id)
)


