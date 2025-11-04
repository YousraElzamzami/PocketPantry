# How to set up PostgreSQL on your local device using Homebrew 

## Prereqs
- macOS + Homebrew

## Repo Structure Justification
I designed the repo like this after doing some research on how we could make our design in such a way that will be flexible for when we transition to hosting this database on AWS RDS and standardize the way that the team will be interacting with the database. It's unfinished but this is my current progress.

## Update
After doing some research and collaborating with Yousra on her work on the database, we decided to instead use an ORM to interact with our database instead of raw SQL because apparently that works better with FastAPI so the structure that has been determined here will likely exist somewhere else.


## First-time setup
Everyone on the team will need to run these commands on their local device to run the database. 

```bash
brew install postgresql@17
echo 'export PATH="/opt/homebrew/opt/postgresql@17/bin:$PATH"' >> ~/.zshrc && exec zsh
brew services start postgresql@17
createuser app_user --pwprompt   # set a local dev password
createdb app_db -O app_user
#cp .env.example .env             # adjust values if needed
#make db-apply                    # runs sql/001_init.sql and sql/002_seed.sql
#make db-psql                     # open a psql shell