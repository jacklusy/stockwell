# Optional remote state — uncomment and configure before a real apply.
# Never commit credentials or state files.
#
# terraform {
#   backend "s3" {
#     bucket         = "stockwell-tf-state"
#     key            = "demo/terraform.tfstate"
#     region         = "eu-west-1"
#     dynamodb_table = "stockwell-tf-locks"
#     encrypt        = true
#   }
# }
