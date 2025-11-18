from datetime import datetime 
from fastapi import FastAPI
from db.rds_db import engine, Base, SessionLocal
from dotenv import load_dotenv


"""
Functions to create:
fetchIngredients(userJWT or sessionLocal thingy)
- takes input of user jwt 
- look at the crud.py file in the app directory 
- return list of datacells from postgresql db associated with current logged in user 


calculateDaysUntilExpiration(ingredientDataCell)
- takes ingredient data cell and returns days until expiration for an indvidual ingredient 

ingredientEvaluationFunction(userJWT)
- 

Pseudocode:
- Retrieve all ingredients stored with associated user that is logged in
- use the JWT token that is associated with the user's login from the main app
to access that user's userID to then poll for all the ingredients that the user has in
their pantry 
- compare ingredient entered expiration date to current date time 
- standard constant: 10
- if ingredient is within 5 days of expiration, multiply the constant by number of days
the ingredient has left, eg. if ingredient has 4 days left, 10 x 4
- take reciprocal of ingredients days + 1 until expiration and multiply the constant by 
the reciprocal to get the score 
- what do we do when ingredients are expired
    - have an expiration marker that leads to the entry being marked off in the database as expired 
    - when an ingredient has been marked as expired, recompute the entire process to update the
    user's recipes that are recommended to no longer account for the expired ingredient 
- How can i take the quantity of the ingredient into account as well for the future?
- things to take into account possible for future improvements:
    - state of the ingredient: opened, closed
    - confidence of expiration when the ingredients expiration is estimated (eventual feature) vs the exact expiration date entered
"""