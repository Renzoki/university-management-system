package org.p4.authentication.model.entity;

public enum SecurityQuestion {
    FIRST_CAR_PLATE("What was the license plate number of your first car?"),
    CHILDHOOD_STREET("What was the name of the street you lived on in third grade?"),
    CHILDHOOD_BEST_FRIEND("What is the full name of your childhood best friend?"),
    PARENTS_MEETING_PLACE("What is the full name of your first grade english teacher?"),
    FIRST_EMPLOYER("What was the name of your first employer?"),
    FIRST_ROOMMATE("What is the full name of your first roommate?");

    private final String question;

    SecurityQuestion(String question) {
        this.question = question;
    }

    public String getQuestion(){
        return question;
    }
}